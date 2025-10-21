import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthenticatedUser {
  id: string;
  userId: string;
  email: string;
  role: string;
  hierarchy: string;
  departmentId?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

// Middleware to verify JWT token and extract user info
export const verifyToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({ message: 'Token não fornecido' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as AuthenticatedUser;
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido' });
  }
};

// Middleware to check role-based permissions
export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }

    const userRole = req.user.role || req.user.hierarchy;
    
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ 
        message: 'Acesso negado. Permissão insuficiente.',
        required: allowedRoles,
        current: userRole
      });
    }

    next();
  };
};

// Specific role middlewares
export const requireAdmin = requireRole(['administrador']);
export const requireSupervisor = requireRole(['supervisor', 'administrador']);
export const requireCollaborator = requireRole(['colaborador', 'supervisor', 'administrador']);

// Middleware to filter data based on user hierarchy
export const filterByHierarchy = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Usuário não autenticado' });
  }

  const userRole = req.user.role || req.user.hierarchy;
  
  // Add hierarchy info to request for controllers to use
  req.userHierarchy = {
    role: userRole,
    canViewAll: userRole === 'administrador',
    canViewDepartment: ['administrador', 'supervisor'].includes(userRole),
    canViewOwn: ['administrador', 'supervisor', 'colaborador'].includes(userRole),
    userId: req.user.userId
  };

  next();
};

// Real authentication middleware that checks for valid user session/token
export const isAuthenticated = async (req: Request & { session?: any }, res: Response, next: NextFunction) => {
  try {
    const { storage } = await import('../storage');
    const authReq = req as AuthenticatedRequest & { session?: any };
    
    // Check if user is authenticated via session or JWT token
    let userId: string | undefined;
    
    // First, check session
    if (req.session?.userId) {
      userId = req.session.userId;
    } 
    // Fallback to JWT token
    else {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as any;
          userId = decoded.userId;
        } catch (error) {
          console.log('❌ Invalid JWT token');
        }
      }
    }
    
    if (!userId) {
      return res.status(401).json({ message: 'Usuário não autenticado' });
    }
    
    // Get user from database
    const user = await storage.getUserById(userId);
    
    if (!user) {
      console.log('❌ User not found in database');
      return res.status(401).json({ message: 'Usuário não encontrado' });
    }
    
    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({ message: 'Usuário inativo' });
    }
    
    authReq.user = {
      id: user.id,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as any,
      hierarchy: user.role,
      departmentId: user.departmentId || undefined
    } as any;
    
    console.log(`✅ User authenticated: ${user.name} (${user.role})`);
    next();
    
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({ message: 'Erro de autenticação' });
  }
};

// Extend Request interface
declare global {
  namespace Express {
    interface Request {
      userHierarchy?: {
        role: string;
        canViewAll: boolean;
        canViewDepartment: boolean;
        canViewOwn: boolean;
        userId: string;
      };
    }
  }
}