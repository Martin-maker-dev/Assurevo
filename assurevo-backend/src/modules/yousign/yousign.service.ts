import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../common/supabase/supabase.service';

const YOUSIGN_API_URL = 'https://api.yousign.app/v3';

@Injectable()
export class YouSignService {
  private readonly apiKey: string;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {
    this.apiKey = config.get<string>('YOUSIGN_API_KEY') ?? '';
  }

  async sendSignature(body: any) {
    const { contractId, documentId, clientEmail, clientName, customMessage, sendSMS, expirationDate } = body;
    const sb = this.supabase.admin;

    if (!this.apiKey) {
      await sb.from('documents').update({
        signature_status: 'sent', sent_at: new Date().toISOString(),
        custom_message: customMessage, yousign_signature_request_id: `simulated_${Date.now()}`,
      }).eq('id', documentId);
      return { success: true, message: 'Signature request simulated', signatureRequestId: `simulated_${Date.now()}` };
    }

    const { data: document, error: docErr } = await sb.from('documents').select('file_url').eq('id', documentId).single();
    if (docErr || !document) throw new BadRequestException('Document not found');

    const pdfRes = await fetch(document.file_url);
    if (!pdfRes.ok) throw new InternalServerErrorException('Failed to download PDF');
    const pdfBuffer = await pdfRes.arrayBuffer();
    const pdfBase64 = Buffer.from(pdfBuffer).toString('base64');

    const yousignHeaders = { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' };

    const sigReqRes = await fetch(`${YOUSIGN_API_URL}/signature_requests`, {
      method: 'POST', headers: yousignHeaders,
      body: JSON.stringify({ name: `Contrat ${contractId}`, delivery_mode: 'email', timezone: 'Europe/Paris', email_custom_note: customMessage, expiration_date: expirationDate }),
    });
    if (!sigReqRes.ok) throw new InternalServerErrorException(await sigReqRes.text());
    const signatureRequest = await sigReqRes.json();

    const docRes = await fetch(`${YOUSIGN_API_URL}/signature_requests/${signatureRequest.id}/documents`, {
      method: 'POST', headers: yousignHeaders,
      body: JSON.stringify({ nature: 'signable_document', parse_anchors: true, file: pdfBase64, name: `contrat_${contractId}.pdf` }),
    });
    if (!docRes.ok) throw new InternalServerErrorException(await docRes.text());
    const yousignDoc = await docRes.json();

    const nameParts = clientName.split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');

    const signerRes = await fetch(`${YOUSIGN_API_URL}/signature_requests/${signatureRequest.id}/signers`, {
      method: 'POST', headers: yousignHeaders,
      body: JSON.stringify({
        info: { first_name: firstName, last_name: lastName, email: clientEmail, locale: 'fr' },
        signature_level: 'electronic_signature',
        signature_authentication_mode: sendSMS ? 'otp_sms' : 'otp_email',
        fields: [{ document_id: yousignDoc.id, type: 'signature', page: 1, x: 100, y: 500, width: 200, height: 50 }],
      }),
    });
    if (!signerRes.ok) throw new InternalServerErrorException(await signerRes.text());

    const activateRes = await fetch(`${YOUSIGN_API_URL}/signature_requests/${signatureRequest.id}/activate`, {
      method: 'POST', headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    if (!activateRes.ok) throw new InternalServerErrorException(await activateRes.text());

    await sb.from('documents').update({
      yousign_signature_request_id: signatureRequest.id,
      signature_status: 'sent', sent_at: new Date().toISOString(), custom_message: customMessage,
    }).eq('id', documentId);

    return { success: true, signatureRequestId: signatureRequest.id };
  }

  async handleWebhook(event: any) {
    const sb = this.supabase.admin;
    const signatureRequestId = event.data?.signature_request?.id;
    if (!signatureRequestId) throw new BadRequestException('No signature request ID in webhook');

    const { data: document, error } = await sb.from('documents').select('*').eq('yousign_signature_request_id', signatureRequestId).single();
    if (error || !document) throw new BadRequestException('Document not found');

    switch (event.event_name) {
      case 'signature_request.completed': {
        const yousignApiKey = this.apiKey;
        if (!yousignApiKey) throw new InternalServerErrorException('YouSign API key not configured');

        const documentId = event.data?.document?.id;
        const dlRes = await fetch(
          `${YOUSIGN_API_URL}/signature_requests/${signatureRequestId}/documents/${documentId}/download`,
          { headers: { Authorization: `Bearer ${yousignApiKey}` } },
        );
        if (!dlRes.ok) throw new InternalServerErrorException('Failed to download signed document');

        const signedPdfBytes = await dlRes.arrayBuffer();

        if (document.file_url) {
          try {
            const urlObj = new URL(document.file_url);
            const match = urlObj.pathname.match(/\/storage\/v1\/object\/public\/documents\/(.+)$/);
            if (match?.[1]) await sb.storage.from('documents').remove([decodeURIComponent(match[1])]);
          } catch {}
        }

        const fileName = `${document.contract_id}_signed_${Date.now()}.pdf`;
        const filePath = `${document.contract_id}/signed/${fileName}`;
        await sb.storage.from('documents').upload(filePath, signedPdfBytes, { contentType: 'application/pdf', upsert: true });
        const { data: urlData } = sb.storage.from('documents').getPublicUrl(filePath);

        await sb.from('documents').update({
          file_url: urlData.publicUrl, signature_status: 'completed', signed_at: new Date().toISOString(),
        }).eq('id', document.id);
        break;
      }
      case 'signature_request.declined':
        await sb.from('documents').update({ signature_status: 'declined' }).eq('id', document.id);
        break;
      case 'signature_request.expired':
        await sb.from('documents').update({ signature_status: 'expired' }).eq('id', document.id);
        break;
      case 'signature_request.signed':
        await sb.from('documents').update({ signature_status: 'signed', signed_at: new Date().toISOString() }).eq('id', document.id);
        break;
      case 'signature_request.opened':
        await sb.from('documents').update({ signature_status: 'opened' }).eq('id', document.id);
        break;
      default:
        console.log('Unhandled YouSign event:', event.event_name);
    }

    return { success: true };
  }
}
