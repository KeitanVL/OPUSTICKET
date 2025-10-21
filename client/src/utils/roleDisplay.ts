// Role display mapping for better UX
export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  'role-admin': 'Administrador',
  'role-supervisor': 'Supervisor', 
  'role-atendente': 'Atendente',
  'role-solicitante': 'Solicitante',
  'admin': 'Administrador',
  'administrador': 'Administrador',
  'supervisor': 'Supervisor',
  'atendente': 'Atendente',
  'solicitante': 'Solicitante',
  'colaborador': 'Colaborador'
};

export const getRoleDisplayName = (role: string): string => {
  return ROLE_DISPLAY_NAMES[role] || role;
};

export const ROLE_COLORS: Record<string, string> = {
  'role-admin': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100',
  'admin': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100',
  'administrador': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100',
  'role-supervisor': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100',
  'supervisor': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100',
  'role-atendente': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100',
  'atendente': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100',
  'role-solicitante': 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100',
  'solicitante': 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100',
  'colaborador': 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100'
};

export const getRoleColor = (role: string): string => {
  return ROLE_COLORS[role] || 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100';
};