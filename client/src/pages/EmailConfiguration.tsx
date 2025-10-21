import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { 
  Mail, 
  Settings, 
  Shield, 
  TestTube,
  CheckCircle,
  AlertCircle,
  Info
} from 'lucide-react';

interface EmailConfig {
  id?: string;
  provider: 'microsoft' | 'sendgrid';
  isActive: boolean;
  microsoftClientId?: string;
  microsoftClientSecret?: string;
  microsoftTenantId?: string;
  sendgridApiKey?: string;
  senderEmail: string;
  senderName: string;
  enableServiceOrderEmails: boolean;
  enableNotifications: boolean;
}

export default function EmailConfiguration() {
  const [config, setConfig] = useState<EmailConfig>({
    provider: 'microsoft',
    isActive: true,
    senderEmail: '',
    senderName: 'TicketFlow Pro',
    enableServiceOrderEmails: true,
    enableNotifications: true
  });
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const { toast } = useToast();

  // Carregar configuração atual
  useEffect(() => {
    loadEmailConfig();
  }, []);

  const loadEmailConfig = async () => {
    try {
      const response = await fetch('/api/email-config', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data) {
          setConfig(data);
        }
      }
    } catch (error) {
      console.error('Erro ao carregar configuração:', error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar a configuração de email.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/email-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(config)
      });

      if (response.ok) {
        const result = await response.json();
        setConfig(result);
        toast({
          title: "Sucesso",
          description: "Configuração de email salva com sucesso!"
        });
      } else {
        throw new Error('Falha ao salvar configuração');
      }
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast({
        title: "Erro",
        description: "Não foi possível salvar a configuração.",
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testEmail) {
      toast({
        title: "Erro",
        description: "Digite um email para teste.",
        variant: "destructive"
      });
      return;
    }

    setTesting(true);
    try {
      const response = await fetch('/api/email-config/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ testEmail })
      });

      const result = await response.json();
      
      if (result.success) {
        toast({
          title: "Sucesso",
          description: result.message
        });
      } else {
        toast({
          title: "Erro",
          description: result.message,
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Erro ao testar:', error);
      toast({
        title: "Erro",
        description: "Não foi possível testar a configuração.",
        variant: "destructive"
      });
    } finally {
      setTesting(false);
    }
  };

  const updateConfig = (field: keyof EmailConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center space-x-3">
        <Mail className="h-6 w-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Configurações de Email</h1>
      </div>

      <div className="grid gap-6">
        {/* Status Geral */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Settings className="h-5 w-5" />
              <span>Status do Sistema</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Label>Sistema de Email Ativo</Label>
                {config.isActive ? (
                  <Badge variant="default" className="bg-green-100 text-green-800">
                    <CheckCircle className="h-3 w-3 mr-1" />
                    Ativo
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    <AlertCircle className="h-3 w-3 mr-1" />
                    Inativo
                  </Badge>
                )}
              </div>
              <Switch
                checked={config.isActive}
                onCheckedChange={(checked) => updateConfig('isActive', checked)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label>Emails de Ordem de Serviço</Label>
              <Switch
                checked={config.enableServiceOrderEmails}
                onCheckedChange={(checked) => updateConfig('enableServiceOrderEmails', checked)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label>Notificações por Email</Label>
              <Switch
                checked={config.enableNotifications}
                onCheckedChange={(checked) => updateConfig('enableNotifications', checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Configurações Gerais */}
        <Card>
          <CardHeader>
            <CardTitle>Configurações Gerais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="provider">Provedor de Email</Label>
                <Select 
                  value={config.provider} 
                  onValueChange={(value: 'microsoft' | 'sendgrid') => updateConfig('provider', value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="microsoft">Microsoft Graph</SelectItem>
                    <SelectItem value="sendgrid">SendGrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="senderName">Nome do Remetente</Label>
                <Input
                  id="senderName"
                  value={config.senderName}
                  onChange={(e) => updateConfig('senderName', e.target.value)}
                  placeholder="TicketFlow Pro"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="senderEmail">Email do Remetente</Label>
              <Input
                id="senderEmail"
                type="email"
                value={config.senderEmail}
                onChange={(e) => updateConfig('senderEmail', e.target.value)}
                placeholder="noreply@empresa.com.br"
              />
            </div>
          </CardContent>
        </Card>

        {/* Configurações Microsoft Graph */}
        {config.provider === 'microsoft' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="h-5 w-5" />
                <span>Microsoft Graph API</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-blue-50 p-3 rounded-md">
                <div className="flex items-start space-x-2">
                  <Info className="h-4 w-4 text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p><strong>Para obter essas credenciais:</strong></p>
                    <ol className="list-decimal list-inside mt-1 space-y-1">
                      <li>Acesse o Azure Portal → Azure Active Directory → App registrations</li>
                      <li>Crie um novo app registration</li>
                      <li>Copie o Application (client) ID</li>
                      <li>Em "Certificates & secrets", crie um novo client secret</li>
                      <li>Adicione a permissão "Mail.Send" (Application permission)</li>
                    </ol>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="clientId">Client ID</Label>
                  <Input
                    id="clientId"
                    value={config.microsoftClientId || ''}
                    onChange={(e) => updateConfig('microsoftClientId', e.target.value)}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tenantId">Tenant ID</Label>
                  <Input
                    id="tenantId"
                    value={config.microsoftTenantId || ''}
                    onChange={(e) => updateConfig('microsoftTenantId', e.target.value)}
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="clientSecret">Client Secret</Label>
                  <Input
                    id="clientSecret"
                    type="password"
                    value={config.microsoftClientSecret || ''}
                    onChange={(e) => updateConfig('microsoftClientSecret', e.target.value)}
                    placeholder={config.microsoftClientSecret ? '***' : 'Cole o client secret aqui'}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Configurações SendGrid */}
        {config.provider === 'sendgrid' && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="h-5 w-5" />
                <span>SendGrid API</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-green-50 p-3 rounded-md">
                <div className="flex items-start space-x-2">
                  <Info className="h-4 w-4 text-green-600 mt-0.5" />
                  <div className="text-sm text-green-800">
                    <p><strong>Para obter a API Key:</strong></p>
                    <ol className="list-decimal list-inside mt-1 space-y-1">
                      <li>Acesse sendgrid.com e faça login</li>
                      <li>Vá em Settings → API Keys</li>
                      <li>Clique em "Create API Key"</li>
                      <li>Selecione "Full Access" ou configure permissões específicas</li>
                      <li>Copie a chave gerada</li>
                    </ol>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sendgridKey">SendGrid API Key</Label>
                <Input
                  id="sendgridKey"
                  type="password"
                  value={config.sendgridApiKey || ''}
                  onChange={(e) => updateConfig('sendgridApiKey', e.target.value)}
                  placeholder={config.sendgridApiKey ? '***' : 'SG.xxxxxxxxx'}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Teste de Configuração */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <TestTube className="h-5 w-5" />
              <span>Testar Configuração</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex space-x-2">
              <Input
                type="email"
                placeholder="Digite um email para teste"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="flex-1"
              />
              <Button 
                onClick={handleTest}
                disabled={testing || !config.isActive}
                variant="outline"
              >
                {testing ? 'Enviando...' : 'Testar'}
              </Button>
            </div>
            
            <p className="text-sm text-gray-600">
              Um email de teste será enviado para verificar se a configuração está funcionando.
            </p>
          </CardContent>
        </Card>

        {/* Botões de Ação */}
        <div className="flex justify-end space-x-2">
          <Button onClick={loadEmailConfig} variant="outline">
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar Configuração'}
          </Button>
        </div>
      </div>
    </div>
  );
}