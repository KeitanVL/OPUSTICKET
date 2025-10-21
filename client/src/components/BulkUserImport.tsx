import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Upload, Download, FileSpreadsheet, Users, AlertCircle, CheckCircle, X } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface BulkImportResult {
  success: number;
  errors: Array<{ row: number; error: string }>;
}

interface BulkUserImportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BulkUserImport({ open, onOpenChange }: BulkUserImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [parsedData, setParsedData] = useState<any[] | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch departments for mapping
  const { data: departments = [] } = useQuery({
    queryKey: ['/api/departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments');
      if (!response.ok) return [];
      return await response.json();
    }
  });

  const bulkImportMutation = useMutation({
    mutationFn: async (users: any[]) => {
      return apiRequest('/api/users/bulk-import', 'POST', { users });
    },
    onSuccess: (data: BulkImportResult) => {
      setImportResult(data);
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      
      if (data.success > 0 && data.errors.length === 0) {
        toast({
          title: "Importação concluída",
          description: `${data.success} usuários importados com sucesso!`,
        });
        setTimeout(() => onOpenChange(false), 2000);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Erro na importação",
        description: error.message || "Erro ao importar usuários",
        variant: "destructive",
      });
    }
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith('.csv')) {
      toast({
        title: "Arquivo inválido",
        description: "Por favor, selecione um arquivo CSV.",
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
    parseCSVFile(selectedFile);
  };

  const parseCSVFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const csv = e.target?.result as string;
      const lines = csv.split('\n').filter(line => line.trim());
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      // Validate required headers
      const requiredHeaders = ['nome', 'email', 'funcao'];
      const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
      
      if (missingHeaders.length > 0) {
        toast({
          title: "Headers obrigatórios ausentes",
          description: `Colunas obrigatórias: ${missingHeaders.join(', ')}`,
          variant: "destructive",
        });
        return;
      }

      const data = lines.slice(1).map((line, index) => {
        const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
        const row: any = {};
        
        headers.forEach((header, i) => {
          if (header === 'nome') row.name = values[i];
          else if (header === 'email') row.email = values[i];
          else if (header === 'funcao') row.role = values[i];
          else if (header === 'departamento') {
            // Try to match department by name
            const dept = departments.find(d => 
              d.name.toLowerCase() === values[i]?.toLowerCase()
            );
            row.departmentId = dept?.id || null;
          }
        });

        return row;
      }).filter(row => row.name && row.email && row.role);

      setParsedData(data);
    };
    
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    const template = 'nome,email,funcao,departamento\nJoão Silva,joao@empresa.com,colaborador,TI\nMaria Santos,maria@empresa.com,supervisor,Financeiro';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-usuarios.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    if (!parsedData || parsedData.length === 0) {
      toast({
        title: "Nenhum dado para importar",
        description: "Por favor, selecione um arquivo CSV válido.",
        variant: "destructive",
      });
      return;
    }

    bulkImportMutation.mutate(parsedData);
  };

  const resetImport = () => {
    setFile(null);
    setParsedData(null);
    setImportResult(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" style={{ color: '#2c4257' }}>
            <Users className="w-6 h-6" />
            Importação em Lote de Usuários
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {!importResult && (
            <>
              {/* Template Download */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Download className="w-5 h-5" />
                    Modelo de Planilha
                  </CardTitle>
                  <CardDescription>
                    Baixe o modelo CSV para estruturar seus dados corretamente
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    onClick={downloadTemplate}
                    variant="outline"
                    className="w-full"
                  >
                    <FileSpreadsheet className="w-4 h-4 mr-2" />
                    Baixar Modelo CSV
                  </Button>
                </CardContent>
              </Card>

              {/* File Upload */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Upload className="w-5 h-5" />
                    Upload do Arquivo
                  </CardTitle>
                  <CardDescription>
                    Selecione o arquivo CSV com os dados dos usuários
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <input
                      type="file"
                      accept=".csv"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="csv-file-input"
                    />
                    <label
                      htmlFor="csv-file-input"
                      className="cursor-pointer flex flex-col items-center gap-2"
                    >
                      <Upload className="w-8 h-8 text-gray-400" />
                      <div className="text-sm text-gray-600">
                        {file ? (
                          <span className="text-green-600 font-medium">
                            {file.name} selecionado
                          </span>
                        ) : (
                          <>
                            Clique para selecionar ou arraste um arquivo CSV
                            <br />
                            <span className="text-xs text-gray-400">
                              Tamanho máximo: 5MB
                            </span>
                          </>
                        )}
                      </div>
                    </label>
                  </div>
                </CardContent>
              </Card>

              {/* Preview Data */}
              {parsedData && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Preview dos Dados</CardTitle>
                    <CardDescription>
                      {parsedData.length} usuários serão importados
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="max-h-40 overflow-y-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left">Nome</th>
                            <th className="px-3 py-2 text-left">Email</th>
                            <th className="px-3 py-2 text-left">Função</th>
                            <th className="px-3 py-2 text-left">Departamento</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedData.slice(0, 5).map((user, index) => (
                            <tr key={index} className="border-b">
                              <td className="px-3 py-2">{user.name}</td>
                              <td className="px-3 py-2">{user.email}</td>
                              <td className="px-3 py-2">{user.role}</td>
                              <td className="px-3 py-2">
                                {user.departmentId 
                                  ? departments.find(d => d.id === user.departmentId)?.name 
                                  : 'Sem departamento'
                                }
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {parsedData.length > 5 && (
                        <p className="text-xs text-gray-500 mt-2">
                          ... e mais {parsedData.length - 5} usuários
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Instructions */}
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Instruções importantes:</strong>
                  <ul className="mt-2 space-y-1 text-sm">
                    <li>• Colunas obrigatórias: <strong>nome, email, funcao</strong></li>
                    <li>• Função deve ser: colaborador, supervisor ou administrador</li>
                    <li>• Senha padrão será: <strong>123456</strong> (usuários devem alterar no primeiro login)</li>
                    <li>• Emails duplicados serão ignorados</li>
                  </ul>
                </AlertDescription>
              </Alert>
            </>
          )}

          {/* Import Result */}
          {importResult && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {importResult.success > 0 && importResult.errors.length === 0 ? (
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  ) : (
                    <AlertCircle className="w-6 h-6 text-orange-600" />
                  )}
                  Resultado da Importação
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">
                      {importResult.success}
                    </div>
                    <div className="text-sm text-green-700">Usuários criados</div>
                  </div>
                  
                  <div className="text-center p-4 bg-red-50 rounded-lg">
                    <div className="text-2xl font-bold text-red-600">
                      {importResult.errors.length}
                    </div>
                    <div className="text-sm text-red-700">Erros encontrados</div>
                  </div>
                </div>

                {importResult.errors.length > 0 && (
                  <div>
                    <h4 className="font-medium text-red-700 mb-2">Erros detalhados:</h4>
                    <div className="max-h-32 overflow-y-auto bg-red-50 p-3 rounded text-sm">
                      {importResult.errors.map((error, index) => (
                        <div key={index} className="text-red-700">
                          Linha {error.row}: {error.error}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter>
          {importResult ? (
            <Button onClick={resetImport} variant="outline">
              Nova Importação
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                onClick={handleImport}
                disabled={!parsedData || bulkImportMutation.isPending}
                style={{ backgroundColor: '#2c4257', color: 'white' }}
              >
                {bulkImportMutation.isPending ? 'Importando...' : 'Importar Usuários'}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}