import { useState } from "react";
import { apiPost } from "@/lib/apiClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

const DocuSealTemplateDebug = () => {
  const [loading, setLoading] = useState(false);
  const [templateData, setTemplateData] = useState<any>(null);
  const [testLoading, setTestLoading] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);

  const testDocuSealAPI = async () => {
    setTestLoading(true);
    try {
      const data = await apiPost('/docuseal/test-api', {});

      console.log('🧪 Test results:', data);
      setTestResults(data);

      if (data.success) {
        toast.success(`API DocuSeal OK ! ${data.extractedFields?.length || 0} champs extraits`);
      } else {
        toast.error("Erreur lors du test de l'API DocuSeal");
      }
    } catch (error: any) {
      console.error('Error testing DocuSeal API:', error);
      toast.error(`Erreur: ${error.message || "Erreur inconnue"}`);
    } finally {
      setTestLoading(false);
    }
  };

  const fetchTemplateFields = async () => {
    setLoading(true);
    try {
      const data = await apiPost('/docuseal/list-template-fields', {});

      console.log('📊 Template data received:', data);
      console.log('📋 Field count:', data?.totalFields || 0);
      console.log('📝 Fields:', data?.fields);

      setTemplateData(data);

      if (data.totalFields === 0) {
        toast.warning("Aucun champ trouvé. Vérifiez les logs dans la console Supabase.");
      } else {
        toast.success(`${data.totalFields} champs trouvés dans le template`);
      }
    } catch (error: any) {
      console.error('Error fetching template fields:', error);
      toast.error(`Erreur: ${error.message || "Erreur inconnue"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tighter uppercase leading-none">Diagnostic Template DocuSeal</h1>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">
            Affiche tous les champs du template DocuSeal pour vérifier le mapping
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={testDocuSealAPI} disabled={testLoading} variant="outline">
            {testLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Test en cours...
              </>
            ) : (
              <>🧪 Tester l'API DocuSeal</>
            )}
          </Button>
          <Button onClick={fetchTemplateFields} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Chargement...
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 mr-2" />
                Charger les champs
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Test Results */}
      {testResults && (
        <Card className="bg-blue-500/10 border-blue-500/20">
          <CardHeader>
            <CardTitle className="text-blue-700 dark:text-blue-400">
              Résultats du test API DocuSeal
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-background rounded-lg">
                  <div className="text-sm text-muted-foreground">Status</div>
                  <div className="text-lg font-semibold">{testResults.analysis?.status || 'N/A'}</div>
                </div>
                <div className="p-3 bg-background rounded-lg">
                  <div className="text-sm text-muted-foreground">Champs extraits</div>
                  <div className="text-lg font-semibold">{testResults.extractedFields?.length || 0}</div>
                </div>
              </div>

              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-blue-700 dark:text-blue-400">
                  Voir l'analyse complète
                </summary>
                <pre className="mt-2 p-4 bg-background rounded-lg overflow-x-auto text-xs">
                  {JSON.stringify(testResults.analysis, null, 2)}
                </pre>
              </details>

              {testResults.extractedFields && testResults.extractedFields.length > 0 && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium text-blue-700 dark:text-blue-400">
                    Voir les champs extraits ({testResults.extractedFields.length})
                  </summary>
                  <div className="mt-2 space-y-2 max-h-96 overflow-y-auto">
                    {testResults.extractedFields.map((field: any, index: number) => (
                      <div key={index} className="p-2 bg-background rounded text-xs">
                        <span className="font-mono text-primary">"{field.name}"</span>
                        <span className="text-muted-foreground ml-2">({field.type})</span>
                        {field.role && <span className="text-amber-500 ml-2">[{field.role}]</span>}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {templateData && templateData.totalFields === 0 && (
        <Card className="p-6 bg-amber-500/10 border-amber-500/20">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-6 h-6 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  Aucun champ trouvé dans le template
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Vérifiez les logs dans le dashboard Supabase (Edge Functions → docuseal-list-template-fields → Logs)
                  pour voir la structure exacte du template retournée par l'API DocuSeal.
                </p>
              </div>
            </div>
            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-medium text-amber-700 dark:text-amber-400">
                Voir les données brutes du template
              </summary>
              <pre className="mt-2 p-4 bg-background rounded-lg overflow-x-auto text-xs">
                {JSON.stringify(templateData, null, 2)}
              </pre>
            </details>
          </div>
        </Card>
      )}

      {templateData && templateData.totalFields > 0 && (
        <>
          {/* Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Résumé</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-primary/10 rounded-lg">
                  <div className="text-3xl font-bold text-primary">{templateData.totalFields}</div>
                  <div className="text-sm text-muted-foreground mt-1">Champs totaux</div>
                </div>
                <div className="text-center p-4 bg-blue-500/10 rounded-lg">
                  <div className="text-3xl font-bold text-blue-500">
                    {templateData.templateId}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">Template ID</div>
                </div>
                <div className="text-center p-4 bg-green-500/10 rounded-lg">
                  <div className="text-3xl font-bold text-green-500">
                    {Object.keys(templateData.fieldsByType || {}).length}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">Types de champs</div>
                </div>
                <div className="text-center p-4 bg-purple-500/10 rounded-lg">
                  <div className="text-3xl font-bold text-purple-500">
                    {templateData.fields?.filter((f: any) => f.required).length || 0}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">Champs requis</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Fields by Type */}
          <Card>
            <CardHeader>
              <CardTitle>Champs par type</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Object.entries(templateData.fieldsByType || {}).map(([type, names]) => (
                  <div key={type} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                    <span className="font-medium">{type}</span>
                    <span className="text-sm text-muted-foreground">
                      {(names as string[]).length} champs
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* All Fields */}
          <Card>
            <CardHeader>
              <CardTitle>Liste complète des champs ({templateData.totalFields})</CardTitle>
              <p className="text-sm text-muted-foreground mt-2">
                Ces noms doivent correspondre exactement aux clés dans le mapping
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {templateData.fields?.map((field: any, index: number) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 bg-muted/30 rounded-lg border border-border/50"
                  >
                    <div className="flex-shrink-0 mt-1">
                      {field.required ? (
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-mono bg-background px-2 py-1 rounded">
                          "{field.name}"
                        </code>
                        <span className="text-xs text-muted-foreground">({field.type})</span>
                        {field.required && (
                          <span className="text-xs px-2 py-0.5 bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded">
                            REQUIS
                          </span>
                        )}
                      </div>
                      {field.default_value && (
                        <div className="text-xs text-muted-foreground mt-1">
                          Valeur par défaut: {field.default_value}
                        </div>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(field.name);
                        toast.success("Nom copié dans le presse-papiers");
                      }}
                    >
                      Copier
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Code Snippet */}
          <Card>
            <CardHeader>
              <CardTitle>Exemple de mapping (copier-coller)</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-xs">
                {`// Mapping pour DocuSeal
const docusealValues: Record<string, string> = {};

${templateData.fieldNames?.slice(0, 10).map((name: string) =>
  `docusealValues["${name}"] = formData.${name.toLowerCase().replace(/[^a-z0-9]/g, '_')};`
).join('\n')}
// ... et ${templateData.fieldNames?.length - 10} autres champs`}
              </pre>
            </CardContent>
          </Card>
        </>
      )}

      {!templateData && !loading && (
        <Card className="p-12 text-center">
          <FileText className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            Cliquez sur le bouton ci-dessus pour charger les champs du template
          </p>
        </Card>
      )}
    </div>
  );
};

export default DocuSealTemplateDebug;
