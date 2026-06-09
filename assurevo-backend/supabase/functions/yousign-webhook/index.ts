import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.79.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const event = await req.json();
    console.log('Received YouSign webhook event:', event.event_name);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const signatureRequestId = event.data?.signature_request?.id;
    
    if (!signatureRequestId) {
      throw new Error('No signature request ID in webhook payload');
    }

    // Trouver le document correspondant
    const { data: document, error: findError } = await supabase
      .from('documents')
      .select('*')
      .eq('yousign_signature_request_id', signatureRequestId)
      .single();

    if (findError || !document) {
      console.error('Document not found for signature request:', signatureRequestId);
      throw new Error('Document not found');
    }

    console.log('Found document:', document.id);

    // Gérer les différents événements
    switch (event.event_name) {
      case 'signature_request.completed':
        console.log('Signature completed, downloading signed document');
        
        const yousignApiKey = Deno.env.get('YOUSIGN_API_KEY');
        if (!yousignApiKey) {
          throw new Error('YouSign API key not configured');
        }

        // Télécharger le document signé
        const documentId = event.data?.document?.id;
        const downloadResponse = await fetch(
          `https://api.yousign.app/v3/signature_requests/${signatureRequestId}/documents/${documentId}/download`,
          {
            headers: {
              'Authorization': `Bearer ${yousignApiKey}`
            }
          }
        );

        if (!downloadResponse.ok) {
          throw new Error('Failed to download signed document');
        }

        const signedPdfBytes = await downloadResponse.arrayBuffer();

        // Delete the unsigned version (HTML file) before uploading the signed version
        if (document.file_url) {
          try {
            // Extract the file path from the URL
            const urlObj = new URL(document.file_url);
            const pathMatch = urlObj.pathname.match(/\/storage\/v1\/object\/public\/documents\/(.+)$/);

            if (pathMatch && pathMatch[1]) {
              const oldFilePath = decodeURIComponent(pathMatch[1]);
              console.log('Deleting unsigned version:', oldFilePath);

              const { error: deleteError } = await supabase.storage
                .from('documents')
                .remove([oldFilePath]);

              if (deleteError) {
                console.error('Error deleting unsigned version:', deleteError);
                // Don't throw - continue with signing even if deletion fails
              } else {
                console.log('Unsigned version deleted successfully');
              }
            }
          } catch (deleteErr) {
            console.error('Error during deletion of unsigned version:', deleteErr);
            // Continue with signing even if deletion fails
          }
        }

        // Uploader dans Supabase Storage
        const fileName = `${document.contract_id}_signed_${Date.now()}.pdf`;
        const filePath = `${document.contract_id}/signed/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('documents')
          .upload(filePath, signedPdfBytes, {
            contentType: 'application/pdf',
            upsert: true
          });

        if (uploadError) throw uploadError;

        // Obtenir l'URL publique
        const { data: { publicUrl } } = supabase.storage
          .from('documents')
          .getPublicUrl(filePath);

        // Mettre à jour le document
        const { error: updateError } = await supabase
          .from('documents')
          .update({
            file_url: publicUrl,
            signature_status: 'completed',
            signed_at: new Date().toISOString()
          })
          .eq('id', document.id);

        if (updateError) throw updateError;

        console.log('Signed document saved successfully');
        break;

      case 'signature_request.declined':
        await supabase
          .from('documents')
          .update({
            signature_status: 'declined'
          })
          .eq('id', document.id);
        console.log('Signature declined');
        break;

      case 'signature_request.expired':
        await supabase
          .from('documents')
          .update({
            signature_status: 'expired'
          })
          .eq('id', document.id);
        console.log('Signature expired');
        break;

      case 'signature_request.signed':
        await supabase
          .from('documents')
          .update({
            signature_status: 'signed',
            signed_at: new Date().toISOString()
          })
          .eq('id', document.id);
        console.log('Document signed');
        break;

      case 'signature_request.opened':
        await supabase
          .from('documents')
          .update({
            signature_status: 'opened'
          })
          .eq('id', document.id);
        console.log('Document opened');
        break;

      default:
        console.log('Unhandled event:', event.event_name);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    );

  } catch (error: any) {
    console.error('Error in yousign-webhook:', error);
    return new Response(
      JSON.stringify({
        error: error.message || 'Internal server error'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    );
  }
});
