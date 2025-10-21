import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { verifyToken, AuthenticatedRequest } from '../middleware/authMiddleware.js';

const router = Router();

// Hash passwords (for demo purposes, these are pre-hashed)
const hashPassword = async (password: string): Promise<string> => {
  return await bcrypt.hash(password, 10);
};

// Verify password
const verifyPassword = async (plainPassword: string, hashedPassword: string): Promise<boolean> => {
  return await bcrypt.compare(plainPassword, hashedPassword);
};

// Generate JWT token
const generateToken = (user: any): string => {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      hierarchy: user.hierarchy
    },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: '24h' }
  );
};

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email e senha são obrigatórios'
      });
    }

    // Import storage to get real users from database
    const { storage } = await import('../storage.js');
    
    // Find user by email in database
    const user = await storage.getUserByEmail(email);
    
    if (!user) {
      return res.status(401).json({
        message: 'Credenciais inválidas'
      });
    }

    // Check if user is active and not blocked
    if (!user.isActive || user.isBlocked) {
      return res.status(401).json({
        message: 'Usuário inativo ou bloqueado'
      });
    }

    // Validate password using bcrypt
    let isValidPassword = false;
    
    console.log('Authenticating user:', email);
    console.log('Stored password:', user.password ? user.password.substring(0, 20) + '...' : 'NO PASSWORD');
    
    try {
      if (user.password) {
        // Check if password is already hashed (starts with $2a$ or $2b$)
        if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
          console.log('Comparing password with bcrypt hash');
          isValidPassword = await bcrypt.compare(password, user.password);
          console.log('Bcrypt comparison result:', isValidPassword);
        } else {
          console.log('Legacy plaintext password detected');
          // Handle legacy plaintext passwords - convert to hash after login
          isValidPassword = (password === user.password);
          if (isValidPassword) {
            // Update with hashed password for future logins
            const hashedPassword = await bcrypt.hash(password, 10);
            await storage.updateUser(user.id, { password: hashedPassword });
            console.log('Password converted to hash for future logins');
          }
        }
      }
      
    } catch (error) {
      console.error('Password validation error:', error);
      isValidPassword = false;
    }

    if (!isValidPassword) {
      return res.status(401).json({
        message: 'Credenciais inválidas'
      });
    }

    // Store user ID in session for session-based auth (check if session exists)
    if (req.session) {
      req.session.userId = user.id;
      console.log(`✅ Session created - User: ${user.name} (${user.role}) - Session ID: ${req.session.userId}`);
    } else {
      console.log('⚠️ Session not available, using token-based auth only');
    }

    // Generate JWT token
    const token = generateToken(user);

    // Update last login time
    await storage.updateUser(user.id, { lastLoginAt: new Date() });

    // Return user data without password
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      message: 'Login realizado com sucesso',
      token,
      user: userWithoutPassword
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      message: 'Erro interno do servidor'
    });
  }
});

// Validate session endpoint
router.get('/validate-session', async (req, res) => {
  try {
    // Check if session exists and has userId
    if (!req.session?.userId) {
      return res.status(401).json({ message: 'Sessão inválida' });
    }

    // Import storage to verify user still exists and is active
    const { storage } = await import('../storage.js');
    const user = await storage.getUserById(req.session.userId);
    
    if (!user || !user.isActive || user.isBlocked) {
      return res.status(401).json({ message: 'Sessão inválida' });
    }

    // Session is valid
    res.json({ valid: true, userId: user.id });
  } catch (error) {
    console.error('Session validation error:', error);
    res.status(500).json({ message: 'Erro ao validar sessão' });
  }
});

// Logout endpoint
router.post('/logout', (req, res) => {
  // Clear session data
  if (req.session) {
    req.session.destroy((err) => {
      if (err) {
        console.error('Session destroy error:', err);
        return res.status(500).json({ message: 'Erro ao fazer logout' });
      }
      res.clearCookie('connect.sid');
      res.json({ message: 'Logout realizado com sucesso' });
    });
  } else {
    res.json({ message: 'Logout realizado com sucesso' });
  }
});

// Get current user endpoint
router.get('/user', async (req, res) => {
  try {
    console.log("🔍 Session data:", req.session);
    console.log("🔍 Session user ID:", req.session?.userId);
    
    if (!req.session?.userId) {
      return res.status(401).json({ message: "Não autenticado" });
    }

    // Import storage to get user from database
    const { storage } = await import('../storage.js');
    
    // Buscar o usuário atual do banco de dados usando o ID da sessão
    const currentUser = await storage.getUserById(req.session.userId);
    if (!currentUser) {
      return res.status(401).json({ message: "Usuário não encontrado" });
    }

    console.log("✅ Authenticated user from session:", `${currentUser.name} (${currentUser.role}) - ID: ${currentUser.id}`);
    
    // Get department data
    let department = null;
    if (currentUser.departmentId) {
      department = await storage.getDepartmentById(currentUser.departmentId);
    }

    // Return user data without password
    const { password: _, ...userWithoutPassword } = currentUser;
    res.json({
      ...userWithoutPassword,
      department: department || { id: currentUser.departmentId, name: 'Sem Departamento' }
    });

  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      message: 'Erro interno do servidor'
    });
  }
});

// Refresh token endpoint
router.post('/refresh', verifyToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: 'Token inválido'
      });
    }

    // Import storage to get user from database
    const { storage } = await import('../storage.js');
    
    // Find user in database
    const user = await storage.getUserById(req.user.userId);
    
    if (!user) {
      return res.status(404).json({
        message: 'Usuário não encontrado'
      });
    }

    // Check if user is still active
    if (!user.isActive || user.isBlocked) {
      return res.status(401).json({
        message: 'Usuário inativo ou bloqueado'
      });
    }

    // Generate new token
    const token = generateToken(user);
    
    res.json({
      message: 'Token renovado com sucesso',
      token
    });

  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      message: 'Erro interno do servidor'
    });
  }
});

export default router;