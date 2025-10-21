import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Eye, EyeOff, LogIn, Mail, Lock, Building2, Shield } from 'lucide-react';
import { FaMicrosoft } from 'react-icons/fa';
import { PublicClientApplication } from '@azure/msal-browser';
import OpusLogoLight from '@assets/Logo Grupo OPUS - azul claro.branco (2)_1760700575983.png';

// MSAL Configuration for popup flow
const msalConfig = {
  auth: {
    clientId: import.meta.env.VITE_MICROSOFT_CLIENT_ID || '',
    authority: `https://login.microsoftonline.com/${import.meta.env.VITE_MICROSOFT_TENANT_ID || 'common'}`,
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage',
    storeAuthStateInCookie: false,
  }
};

const msalInstance = import.meta.env.VITE_MICROSOFT_CLIENT_ID 
  ? new PublicClientApplication(msalConfig) 
  : null;

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMicrosoftLoading, setIsMicrosoftLoading] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        console.log('Login bem-sucedido, dados recebidos:', data);
        
        // Store authentication data
        localStorage.setItem('authToken', data.token);
        localStorage.setItem('currentUser', JSON.stringify(data.user));

        toast({
          title: "Login realizado com sucesso",
          description: `Bem-vindo(a), ${data.user.name}!`,
        });

        console.log('Redirecionando para dashboard...');
        
        // Force page reload to reinitialize auth state
        window.location.href = '/';
      } else {
        toast({
          title: "Erro no login",
          description: data.message || "Credenciais inválidas",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Erro no login",
        description: "Erro de conexão com o servidor",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleMicrosoftLogin = async () => {
    if (!msalInstance) {
      toast({
        title: "Microsoft OAuth não configurado",
        description: "As credenciais Microsoft OAuth não foram configuradas. Entre em contato com o administrador.",
        variant: "destructive",
      });
      return;
    }

    setIsMicrosoftLoading(true);

    try {
      await msalInstance.initialize();

      // Use standard popup flow - works best for iframe environments
      const loginResponse = await msalInstance.loginPopup({
        scopes: ['User.Read'],
        prompt: 'select_account',
      });

      if (!loginResponse || !loginResponse.accessToken) {
        throw new Error('No access token received from Microsoft');
      }

      // Send token to backend for validation
      const response = await fetch('/api/auth/microsoft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ accessToken: loginResponse.accessToken }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('authToken', 'microsoft-oauth');
        localStorage.setItem('currentUser', JSON.stringify(data.user));

        toast({
          title: "Login realizado com sucesso",
          description: `Bem-vindo(a), ${data.user.name}!`,
        });

        window.location.href = '/';
      } else {
        toast({
          title: "Erro no login Microsoft",
          description: data.message || "Domínio não autorizado ou erro de autenticação",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error('Microsoft login error:', error);
      
      if (error.errorCode === 'user_cancelled') {
        toast({
          title: "Login cancelado",
          description: "Você cancelou o login com Microsoft.",
        });
      } else if (error.errorCode === 'popup_window_error') {
        toast({
          title: "Popup bloqueado",
          description: "Por favor, permita popups para este site nas configurações do navegador.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Erro no login Microsoft",
          description: error.errorMessage || "Erro ao autenticar. Verifique se o app está configurado como Single-Page Application no Azure AD.",
          variant: "destructive",
        });
      }
    } finally {
      setIsMicrosoftLoading(false);
    }
  };



  return (
    <div className="min-h-screen bg-gradient-to-br from-[#2c4257] via-[#3a5267] to-[#6b8fb0] flex items-center justify-center p-4">
      <div className="w-full max-w-6xl flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
        
        {/* Left Side - Branding */}
        <div className="flex-1 text-center lg:text-left text-white space-y-6">
          <div className="flex justify-center lg:justify-start">
            <img 
              src={OpusLogoLight}
              alt="Grupo OPUS" 
              className="h-16 w-auto"
            />
          </div>
          
          <div className="space-y-4">
            <h1 className="text-4xl lg:text-5xl font-bold">
              TicketFlow
            </h1>
            <p className="text-xl text-blue-100">
              Sistema Avançado de Gestão de Tickets
            </p>
            <p className="text-blue-200 max-w-md mx-auto lg:mx-0">
              Controle total sobre seus tickets de suporte com workflow inteligente e análises avançadas.
            </p>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
            <div className="bg-white/10 rounded-lg p-6 backdrop-blur-sm text-center hover:bg-white/20 transition-all duration-300">
              <Shield className="h-10 w-10 text-blue-200 mx-auto mb-3" />
              <h3 className="font-semibold text-white mb-2">Segurança</h3>
              <p className="text-sm text-blue-200 leading-relaxed">Controle de acesso por hierarquia</p>
            </div>
            <div className="bg-white/10 rounded-lg p-6 backdrop-blur-sm text-center hover:bg-white/20 transition-all duration-300">
              <Building2 className="h-10 w-10 text-blue-200 mx-auto mb-3" />
              <h3 className="font-semibold text-white mb-2">Multi-departamental</h3>
              <p className="text-sm text-blue-200 leading-relaxed">Gestão por setores</p>
            </div>
            <div className="bg-white/10 rounded-lg p-6 backdrop-blur-sm text-center hover:bg-white/20 transition-all duration-300">
              <LogIn className="h-10 w-10 text-blue-200 mx-auto mb-3" />
              <h3 className="font-semibold text-white mb-2">Analytics</h3>
              <p className="text-sm text-blue-200 leading-relaxed">Relatórios em tempo real</p>
            </div>
          </div>
        </div>

        {/* Right Side - Login Form */}
        <div className="w-full max-w-md">
          <Card className="shadow-2xl border-0">
            <CardHeader className="text-center pb-4">
              <CardTitle className="text-2xl font-bold text-gray-900">
                Acesso ao Sistema
              </CardTitle>
              <CardDescription>
                Entre com suas credenciais para continuar
              </CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="seu.email@opus.com.br"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10"
                      required
                      data-testid="input-email"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Digite sua senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10"
                      required
                      data-testid="input-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-[#2c4257] hover:bg-[#1e2e3a] text-white"
                  disabled={isLoading}
                  data-testid="button-login"
                >
                  {isLoading ? 'Entrando...' : 'Entrar'}
                  <LogIn className="ml-2 h-4 w-4" />
                </Button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-muted-foreground">Ou continue com</span>
                </div>
              </div>

              <Button 
                variant="outline" 
                className="w-full" 
                onClick={handleMicrosoftLogin}
                disabled={isMicrosoftLoading}
                data-testid="button-microsoft-login"
              >
                <FaMicrosoft className="mr-2 h-4 w-4 text-blue-600" />
                {isMicrosoftLoading ? 'Autenticando...' : 'Acessar com Microsoft'}
              </Button>

            </CardContent>
          </Card>
          
          <div className="mt-4 text-center">
            <p className="text-sm text-white/80">
              © 2025 Grupo OPUS. Sistema desenvolvido para uso interno.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;