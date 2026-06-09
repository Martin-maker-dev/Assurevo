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
    const {
      contractId,
      documentId,
      clientEmail,
      clientName,
      customMessage,
      sendCopy,
      sendSMS,
      expirationDate
    } = await req.json();

    console.log('Starting signature request for contract:', contractId);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get YouSign API key (will be added later)
    const yousignApiKey = Deno.env.get('YOUSIGN_API_KEY');
    
    if (!yousignApiKey) {
      // Pour l'instant, on simule l'envoi
      console.log('YouSign API key not configured, simulating signature request');
      
      // Mettre à jour le document avec un statut simulé
      const { error: updateError } = await supabase
        .from('documents')
        .update({
          signature_status: 'sent',
          sent_at: new Date().toISOString(),
          custom_message: customMessage,
          yousign_signature_request_id: `simulated_${Date.now()}`
        })
        .eq('id', documentId);

      if (updateError) throw updateError;

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Signature request simulated (YouSign API key not configured)',
          signatureRequestId: `simulated_${Date.now()}`
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200
        }
      );
    }

    // Récupérer le document
    const { data: document, error: docError } = await supabase
      .from('documents')
      .select('file_url')
      .eq('id', documentId)
      .single();

    if (docError || !document) {
      throw new Error('Document not found');
    }

    // Télécharger le PDF depuis Storage
    const pdfResponse = await fetch(document.file_url);
    const pdfBuffer = await pdfResponse.arrayBuffer();
    const pdfBase64 = btoa(String.fromCharCode(...new Uint8Array(pdfBuffer)));

    // YouSign API v3 - Créer la signature request
    const YOUSIGN_API_URL = 'https://api.yousign.app/v3';
    
    // Étape 1: Créer la signature request
    const signatureRequestResponse = await fetch(
      `${YOUSIGN_API_URL}/signature_requests`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${yousignApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: `Contrat ${contractId}`,
          delivery_mode: 'email',
          timezone: 'Europe/Paris',
          email_custom_note: customMessage,
          expiration_date: expirationDate
        })
      }
    );

    if (!signatureRequestResponse.ok) {
      const errorText = await signatureRequestResponse.text();
      throw new Error(`YouSign API error: ${errorText}`);
    }

    const signatureRequest = await signatureRequestResponse.json();
    const signatureRequestId = signatureRequest.id;

    console.log('Signature request created:', signatureRequestId);

    // Étape 2: Ajouter le document
    const documentResponse = await fetch(
      `${YOUSIGN_API_URL}/signature_requests/${signatureRequestId}/documents`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${yousignApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nature: 'signable_document',
          parse_anchors: true,
          file: pdfBase64,
          name: `contrat_${contractId}.pdf`
        })
      }
    );

    if (!documentResponse.ok) {
      const errorText = await documentResponse.text();
      throw new Error(`YouSign document error: ${errorText}`);
    }

    const yousignDocument = await documentResponse.json();
    console.log('Document added:', yousignDocument.id);

    // Étape 3: Ajouter le signataire
    const [firstName, ...lastNameParts] = clientName.split(' ');
    const lastName = lastNameParts.join(' ');

    const signerResponse = await fetch(
      `${YOUSIGN_API_URL}/signature_requests/${signatureRequestId}/signers`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${yousignApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          info: {
            first_name: firstName,
            last_name: lastName,
            email: clientEmail,
            locale: 'fr'
          },
          signature_level: 'electronic_signature',
          signature_authentication_mode: sendSMS ? 'otp_sms' : 'otp_email',
          fields: [
            {
              document_id: yousignDocument.id,
              type: 'signature',
              page: 1,
              x: 100,
              y: 500,
              width: 200,
              height: 50
            }
          ]
        })
      }
    );

    if (!signerResponse.ok) {
      const errorText = await signerResponse.text();
      throw new Error(`YouSign signer error: ${errorText}`);
    }

    console.log('Signer added');

    // Étape 4: Activer la signature request
    const activateResponse = await fetch(
      `${YOUSIGN_API_URL}/signature_requests/${signatureRequestId}/activate`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${yousignApiKey}`
        }
      }
    );

    if (!activateResponse.ok) {
      const errorText = await activateResponse.text();
      throw new Error(`YouSign activation error: ${errorText}`);
    }

    console.log('Signature request activated');

    // Mettre à jour le document dans la base de données
    const { error: updateError } = await supabase
      .from('documents')
      .update({
        yousign_signature_request_id: signatureRequestId,
        signature_status: 'sent',
        sent_at: new Date().toISOString(),
        custom_message: customMessage
      })
      .eq('id', documentId);

    if (updateError) throw updateError;

    return new Response(
      JSON.stringify({
        success: true,
        signatureRequestId
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    );

  } catch (error: any) {
    console.error('Error in yousign-send-signature:', error);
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
