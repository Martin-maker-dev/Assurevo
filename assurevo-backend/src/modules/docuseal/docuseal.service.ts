import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../../common/supabase/supabase.service';

function mapBulletinFormDataToDocuSealValues(
  formData: any,
  lead?: any,
  contract?: any,
  profile?: any,
): Record<string, any> {
  const values: Record<string, any> = {};
  if (formData.dateEffet) values["Date d'effet"] = formData.dateEffet;
  const adherent = formData.adherent;
  if (adherent) {
    values['Civilite'] = adherent.civilite;
    values["Nom d'usage"] = adherent.nomUsage || lead?.last_name || '';
    values['Prenom'] = adherent.prenom || lead?.first_name || '';
    values['Nom de naissance'] = adherent.nomNaissance || '';
    values['Date de naissance'] = adherent.dateNaissance || '';
    values['Code postal de la commune de naissance'] = adherent.codePostalNaissance || '';
    values['Commune de naissance'] = adherent.communeNaissance || '';
    values['Departement de naissance'] = adherent.departementNaissance || '';
    values['Pays de naissance'] = adherent.paysNaissance || 'France';
    values['Domicile fiscal'] = adherent.domicileFiscal;
    values['Situation de famille'] = adherent.situationFamiliale;
    values['Profession'] = adherent.profession || '';
    values['Statut professionnel'] = adherent.statutProfessionnel;
    if (adherent.statutProfessionnel === 'Autre' && adherent.statutProfessionnelAutre) {
      values['Statut professionnel autre'] = adherent.statutProfessionnelAutre;
    }
    values['Adresse'] = adherent.adresse || lead?.address || '';
    values['Code Postal'] = adherent.codePostal || lead?.postal_code || '';
    values['Ville'] = adherent.ville || lead?.city || '';
    values['Pays'] = adherent.pays || 'France';
    if (adherent.telephoneFixe) values['N de telephone fixe'] = adherent.telephoneFixe;
    values['N de telephone mobile'] = adherent.telephoneMobile || lead?.phone || '';
    values['Adresse Mail'] = adherent.email || lead?.email || '';
    values['Document presente'] = adherent.documentPresente;
  }
  if (formData.cotisation) {
    const c = formData.cotisation;
    values['Montant de la cotisation annuelle'] = c.montantAnnuel.toString();
    values['Periodicite du paiement'] = c.periodicite;
    values['Cotisation'] = c.cotisationsDeductibles ? 'Oui' : 'Non';
    if (c.cotisationsDeductibles && c.regimeFiscal) values['Regime fiscal'] = c.regimeFiscal;
  }
  if (formData.planInvestissement) {
    const plan = formData.planInvestissement;
    values['Type de gestion'] = plan.typeGestion;
    if (plan.profilGestionPilotee) values['Profil gestion pilotee'] = plan.profilGestionPilotee;
    if (plan.retraiteEnEuro !== undefined) values['RETRAITE EN EURO'] = `${plan.retraiteEnEuro} %`;
    if (plan.epargneEnUC !== undefined) values['EPARGNE EN UC'] = `${plan.epargneEnUC} %`;
    if (plan.tauxSortieRente !== undefined) values['Taux de sortie en rente'] = `${plan.tauxSortieRente} %`;
  }
  if (formData.lieuSignature) values['Fait a'] = formData.lieuSignature;
  if (formData.dateSignature) values['Le'] = formData.dateSignature;
  if (formData.convention) values['Convention'] = formData.convention;
  if (formData.numeroProposition) values['N de proposition'] = formData.numeroProposition;
  if (formData.codeConseil || profile?.id) values['Code conseil'] = formData.codeConseil || profile?.id || '';
  if (formData.nomConseil || (profile?.first_name && profile?.last_name)) {
    values['Nom conseil'] = formData.nomConseil || `${profile?.first_name} ${profile?.last_name}`.trim();
  }
  if (formData.nomInspecteur) values['Nom inspecteur'] = formData.nomInspecteur;
  if (contract?.contract_number) values['Numero de contrat'] = contract.contract_number;
  return values;
}

@Injectable()
export class DocusealService {
  private readonly apiKey: string;
  private readonly apiUrl: string;
  private readonly bulletinTemplateId: number;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {
    this.apiKey = config.get<string>('DOCUSEAL_API_KEY') ?? '';
    this.apiUrl = config.get<string>('DOCUSEAL_API_URL') ?? 'https://api.docuseal.com';
    this.bulletinTemplateId = parseInt(
      config.get<string>('DOCUSEAL_BULLETIN_TEMPLATE_ID') ?? '299680',
      10,
    );
  }

  private headers() {
    return { 'X-Auth-Token': this.apiKey, 'Content-Type': 'application/json' };
  }

  async sendSignature(body: any) {
    const {
      contractId, documentId, documentType, clientEmail, clientName,
      agentEmail, agentName, customMessage, sendSMS, expirationDate, templateId, formData,
    } = body;

    if (!documentId) throw new BadRequestException('documentId is required');
    if (!clientEmail || !clientName) throw new BadRequestException('clientEmail and clientName are required');
    if (!contractId) throw new BadRequestException('contractId is required');

    const sb = this.supabase.admin;

    const { data: docTypeData } = await sb.from('documents').select('document_type').eq('id', documentId).single();
    const actualDocumentType = docTypeData?.document_type;
    const isBulletin = actualDocumentType === 'bulletin_souscription';

    if (isBulletin && (!agentEmail || !agentName)) {
      throw new BadRequestException("agentEmail and agentName are required for bulletin de souscription");
    }

    if (!this.apiKey) {
      await sb.from('documents').update({
        signature_status: 'sent', sent_at: new Date().toISOString(),
        custom_message: customMessage, signature_request_id: `simulated_${Date.now()}`, signature_provider: 'docuseal',
      }).eq('id', documentId);
      return { success: true, message: 'Signature request simulated', signatureRequestId: `simulated_${Date.now()}` };
    }

    const { data: document, error: docError } = await sb.from('documents').select('file_url').eq('id', documentId).single();
    if (docError || !document?.file_url) throw new BadRequestException('Document not found or no file_url');

    const urlParts = document.file_url.split('/storage/v1/object/public/');
    if (urlParts.length < 2) throw new BadRequestException('Invalid file URL format');
    const storagePath = urlParts[1];
    const pathParts = storagePath.split('/');
    const bucket = pathParts[0];
    const filePath = pathParts.slice(1).join('/');

    const { data: pdfData, error: dlErr } = await sb.storage.from(bucket).download(filePath);
    if (dlErr || !pdfData) throw new InternalServerErrorException(`Failed to download PDF: ${dlErr?.message}`);

    const pdfBuffer = await pdfData.arrayBuffer();
    const pdfBase64 = Buffer.from(pdfBuffer).toString('base64');

    let prefilledValues: Record<string, any> = {};
    if (isBulletin && formData) {
      let leadData = null;
      const { data: contractRow } = await sb.from('contracts').select('lead_id').eq('id', contractId).single();
      if (contractRow?.lead_id) {
        const { data: lead } = await sb.from('leads').select('*').eq('id', contractRow.lead_id).single();
        leadData = lead;
      }
      const { data: contractData } = await sb.from('contracts').select('*').eq('id', contractId).single();
      const { data: profileData } = await sb.from('profiles').select('*').eq('email', agentEmail).single();
      prefilledValues = mapBulletinFormDataToDocuSealValues(formData, leadData, contractData, profileData);
    }

    const signatureFields = this.buildSignatureFields(actualDocumentType);
    let finalTemplateId = templateId;

    if (!finalTemplateId) {
      const templateRes = await fetch(`${this.apiUrl}/templates/pdf`, {
        method: 'POST', headers: this.headers(),
        body: JSON.stringify({
          name: `Contrat ${contractId}`,
          external_id: `contract_${contractId}_${Date.now()}`,
          documents: [{ name: `contrat_${contractId}.pdf`, file: pdfBase64, fields: signatureFields }],
        }),
      });
      if (!templateRes.ok) throw new InternalServerErrorException(await templateRes.text());
      const tmpl = await templateRes.json();
      finalTemplateId = tmpl.id;
    }

    const submitters = isBulletin
      ? [{ role: 'Conseil', email: agentEmail, name: agentName, send_email: true },
         { role: 'Client', email: clientEmail, name: clientName, send_email: true }]
      : [{ role: 'Client', email: clientEmail, name: clientName, send_email: true }];

    let emailBody = customMessage || `Bonjour,\n\nVous avez recu une demande de signature pour votre contrat d'assurance.`;
    if (!emailBody.includes('{{submitter.link}}')) {
      emailBody += '\n\nCliquez sur le lien suivant pour signer :\n{{submitter.link}}\n\nCordialement';
    }

    const submissionData: any = {
      template_id: finalTemplateId, send_email: true, send_sms: sendSMS || false,
      expire_at: expirationDate || undefined,
      message: { subject: isBulletin ? `Bulletin de souscription - Contrat ${contractId}` : `Demande de signature - Contrat ${contractId}`, body: emailBody },
      submitters,
    };
    if (Object.keys(prefilledValues).length > 0) submissionData.values = prefilledValues;

    const subRes = await fetch(`${this.apiUrl}/submissions`, {
      method: 'POST', headers: this.headers(), body: JSON.stringify(submissionData),
    });
    if (!subRes.ok) throw new InternalServerErrorException(await subRes.text());

    const result = await subRes.json();
    const submitter = Array.isArray(result) ? result[0] : result;
    const submissionId = submitter.submission_id;
    const submitterId = submitter.id;
    const docusealUrl = submitter.slug ? `https://docuseal.eu/d/${submitter.slug}` : null;

    await sb.from('documents').update({
      signature_request_id: submissionId.toString(),
      docuseal_submission_id: submissionId.toString(),
      docuseal_submitter_id: submitterId?.toString() || null,
      docuseal_url: docusealUrl,
      signature_status: 'sent', signature_provider: 'docuseal',
      sent_at: new Date().toISOString(), custom_message: customMessage,
    }).eq('id', documentId);

    return { success: true, submissionId, submitterId, docusealUrl, templateId: finalTemplateId };
  }

  private buildSignatureFields(docType: string | null) {
    if (docType === 'devoir_conseil') {
      return [{ name: 'Signature Client', type: 'signature', role: 'Client', required: true, areas: [{ page: 3, x: 0.35, y: 0.65, w: 0.30, h: 0.15 }] }];
    }
    if (docType === 'bulletin_souscription') {
      return [
        { name: 'Signature Conseil', type: 'signature', role: 'Conseil', required: true, areas: [{ page: 5, x: 0.15, y: 0.55, w: 0.25, h: 0.12 }] },
        { name: 'Signature Adherent', type: 'signature', role: 'Client', required: true, areas: [{ page: 5, x: 0.55, y: 0.55, w: 0.25, h: 0.12 }] },
      ];
    }
    return [
      { name: 'Signature Client', type: 'signature', role: 'Client', required: true, areas: [{ page: 1, x: 0.15, y: 0.85, w: 0.25, h: 0.08 }] },
      { name: 'Date', type: 'date', role: 'Client', required: true, areas: [{ page: 1, x: 0.15, y: 0.75, w: 0.15, h: 0.04 }] },
    ];
  }

  async createSubmission(body: any) {
    const { contractId, documentId, leadData, contractData, formData, agentEmail, agentName, clientEmail, clientName } = body;

    if (!this.apiKey) throw new BadRequestException('DOCUSEAL_API_KEY not configured');

    const sb = this.supabase.admin;
    const { data: profileData } = await sb.from('profiles').select('*').eq('email', agentEmail).single();
    const prefilledValues = mapBulletinFormDataToDocuSealValues(formData, leadData, contractData, profileData);

    const submitters: any[] = [
      { role: 'Agent', email: agentEmail, name: agentName, send_email: false, values: prefilledValues },
    ];
    if (clientEmail && clientName) {
      submitters.push({ role: 'Client', email: clientEmail, name: clientName, send_email: false, values: prefilledValues });
    }

    const payload = {
      template_id: this.bulletinTemplateId, send_email: false, embedded: true,
      submitters, values: prefilledValues,
      metadata: { contract_id: contractId, document_id: documentId },
    };

    const res = await fetch(`${this.apiUrl}/submissions`, {
      method: 'POST', headers: this.headers(), body: JSON.stringify(payload),
    });
    if (!res.ok) throw new InternalServerErrorException(await res.text());

    const submissionData = await res.json();
    const allSubmitters = Array.isArray(submissionData) ? submissionData : [submissionData];
    const agentSubmitter = allSubmitters.find((s: any) => s.email === agentEmail);
    const clientSubmitter = allSubmitters.find((s: any) => s.email === clientEmail);

    if (!agentSubmitter) throw new InternalServerErrorException('Agent submitter not found in DocuSeal response');

    const submissionId = agentSubmitter.submission_id;
    const agentSubmitterId = agentSubmitter.id;
    const clientSubmitterId = clientSubmitter?.id;
    const embedUrl = agentSubmitter.embed_src || (agentSubmitter.slug ? `https://docuseal.com/s/${agentSubmitter.slug}` : null);

    if (!embedUrl) throw new InternalServerErrorException('No embed URL found in DocuSeal response');

    const { data: existingDoc } = await sb.from('documents').select('metadata').eq('id', documentId).single();
    const updateData: any = {
      signature_request_id: submissionId.toString(), docuseal_submission_id: submissionId.toString(),
      docuseal_submitter_id: agentSubmitterId?.toString() || null,
      signature_provider: 'docuseal', signature_status: 'pending',
    };
    if (clientSubmitterId) {
      updateData.metadata = { ...(existingDoc?.metadata || {}), client_submitter_id: clientSubmitterId.toString() };
    }

    await sb.from('documents').update(updateData).eq('id', documentId);

    return { success: true, submissionId, agentSubmitterId, clientSubmitterId, embedUrl };
  }

  async sendToClient(body: any) {
    const { contractId, documentId, clientEmail, clientName, agentName } = body;
    if (!this.apiKey) throw new BadRequestException('DOCUSEAL_API_KEY not configured');

    const sb = this.supabase.admin;
    const { data: document, error: docError } = await sb.from('documents').select('*').eq('id', documentId).single();
    if (docError || !document) throw new BadRequestException('Document not found');

    const submissionId = document.docuseal_submission_id || document.signature_request_id;
    if (!submissionId) throw new BadRequestException('No submission ID found for this document');

    const getRes = await fetch(`${this.apiUrl}/submissions/${submissionId}`, {
      method: 'GET', headers: this.headers(),
    });
    if (!getRes.ok) throw new InternalServerErrorException(`Failed to get submission: ${getRes.status}`);

    const submissionData = await getRes.json();
    const submitters = submissionData.submitters || [];
    const clientSubmitter = submitters.find((s: any) =>
      s.email?.toLowerCase() === clientEmail?.toLowerCase() || s.role === 'Client',
    );
    if (!clientSubmitter) throw new BadRequestException(`Client submitter not found for email: ${clientEmail}`);

    if (clientSubmitter.status === 'completed') {
      return { success: true, message: 'Client has already signed the document', submitterId: clientSubmitter.id };
    }

    const updatePayload = {
      send_email: true,
      message: {
        subject: 'Votre bulletin de souscription a signer',
        body: `Bonjour ${clientName},\n\nVotre bulletin de souscription est pret pour signature.\n\nPour signer votre document :\n{{submitter.link}}\n\nCordialement,\n${agentName}`,
      },
    };

    const res = await fetch(`${this.apiUrl}/submitters/${clientSubmitter.id}`, {
      method: 'PUT', headers: this.headers(), body: JSON.stringify(updatePayload),
    });
    if (!res.ok) throw new InternalServerErrorException(await res.text());

    await sb.from('contracts').update({ status: 'bulletin_envoye', updated_at: new Date().toISOString() }).eq('id', contractId);

    return { success: true, message: 'Document sent to client for signature', submitterId: clientSubmitter.id };
  }

  async listTemplateFields(templateId?: string | number) {
    if (!this.apiKey) throw new BadRequestException('DOCUSEAL_API_KEY not configured');
    const templateIdToUse = templateId || this.bulletinTemplateId;

    const res = await fetch(`${this.apiUrl}/templates/${templateIdToUse}`, {
      method: 'GET', headers: this.headers(),
    });
    if (!res.ok) throw new InternalServerErrorException(await res.text());

    const templateData = await res.json();
    const fields: any[] = [];

    if (templateData.schema && Array.isArray(templateData.schema)) {
      templateData.schema.forEach((page: any, pi: number) => {
        (page.fields || []).forEach((field: any) => {
          fields.push({ name: field.name || `Unnamed ${fields.length + 1}`, type: field.type, required: field.required || false, page: pi + 1 });
        });
      });
    }
    if (fields.length === 0 && Array.isArray(templateData.fields)) {
      templateData.fields.forEach((field: any) => {
        fields.push({ name: field.name || `Unnamed ${fields.length + 1}`, type: field.type, required: field.required || false });
      });
    }
    if (fields.length === 0 && Array.isArray(templateData.submitters)) {
      templateData.submitters.forEach((sub: any) => {
        (sub.fields || []).forEach((field: any) => {
          fields.push({ name: field.name || `Unnamed ${fields.length + 1}`, type: field.type, required: field.required || false, role: sub.role });
        });
      });
    }

    return { success: true, templateId: templateIdToUse, totalFields: fields.length, fields, fieldNames: fields.map((f) => f.name) };
  }

  async testApi() {
    if (!this.apiKey) throw new BadRequestException('DOCUSEAL_API_KEY not configured');
    const res = await fetch(`${this.apiUrl}/templates/${this.bulletinTemplateId}`, {
      method: 'GET', headers: this.headers(),
    });
    const templateData = await res.json();
    return { success: true, status: res.status, templateId: this.bulletinTemplateId, topLevelKeys: Object.keys(templateData) };
  }

  async handleDocusealWebhook(payload: any) {
    const sb = this.supabase.admin;
    const eventType = payload.event_type;
    const submissionId = payload.data?.submission_id;
    if (!submissionId) throw new BadRequestException('No submission ID in webhook payload');

    const { data: document, error: findError } = await sb
      .from('documents').select('*').eq('docuseal_submission_id', submissionId.toString()).single();
    if (findError || !document) {
      console.log('Document not found for submission:', submissionId);
      return { success: true, message: 'Not matched' };
    }

    let updateData: any = {};
    switch (eventType) {
      case 'form.viewed':
        if (payload.data?.role === 'Client') updateData = { signature_status: 'viewed' };
        else return { success: true, message: 'Agent view - not updated' };
        break;
      case 'form.started':
        if (payload.data?.role === 'Client') updateData = { signature_status: 'opened' };
        else return { success: true, message: 'Agent interaction - not updated' };
        break;
      case 'form.completed': {
        const submitterRole = payload.data?.role;
        const submissionStatus = payload.data?.submission?.status;
        const { data: agentProfile } = await sb.from('profiles').select('email').eq('id', document.created_by).single();
        const isAgent = submitterRole === 'Agent' || payload.data?.email === agentProfile?.email;

        if (isAgent && ['pending', 'agent_signed'].includes(document.signature_status)) {
          updateData = { signature_status: 'agent_signed', signed_at: payload.data?.completed_at || new Date().toISOString() };
          break;
        }
        if (submissionStatus !== 'completed') {
          updateData = { signature_status: document.signature_status === 'pending' ? 'agent_signed' : document.signature_status };
          break;
        }

        const documentUrl = payload.data?.documents?.[0]?.url || payload.data?.submission?.combined_document_url;
        if (!documentUrl) { updateData = { signature_status: 'completed', signed_at: new Date().toISOString() }; break; }

        const dlRes = await fetch(documentUrl);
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

        updateData = { file_url: urlData.publicUrl, signature_status: 'completed', signed_at: payload.data?.completed_at || new Date().toISOString() };

        if (document.document_type === 'bulletin_souscription' && payload.data?.submission?.values && document.contract_id) {
          const vals = payload.data.submission.values;
          const contractUpdates: any = {};
          const montantAnnuel = vals['Montant de la cotisation annuelle'];
          if (montantAnnuel) {
            const amt = parseFloat(String(montantAnnuel).replace(/[^\d.-]/g, ''));
            if (!isNaN(amt) && amt > 0) contractUpdates.premium_amount = amt;
          }
          contractUpdates.status = 'bulletin_signe';
          if (Object.keys(contractUpdates).length > 0) {
            await sb.from('contracts').update(contractUpdates).eq('id', document.contract_id);
          }
        }
        break;
      }
      case 'form.declined':
        updateData = { signature_status: 'declined' }; break;
      case 'form.expired':
        updateData = { signature_status: 'expired' }; break;
      default:
        return { success: true, message: 'Event type not handled' };
    }

    if (Object.keys(updateData).length > 0) {
      await sb.from('documents').update(updateData).eq('id', document.id);
    }

    return { success: true, documentId: document.id, status: updateData.signature_status };
  }

  async handleBordereauWebhook(payload: any) {
    const sb = this.supabase.admin;
    const eventType = payload.event_type || payload.type;
    const submissionId = (payload.data?.submission_id || payload.submission_id)?.toString();
    if (!submissionId) return { received: true };

    const { data: bordereau, error } = await sb
      .from('bordereaux').select('id, signature_status').eq('docuseal_submission_id', submissionId).maybeSingle();

    if (error || !bordereau) return { received: true, matched: false };

    const now = new Date().toISOString();
    const updates: Record<string, any> = {};
    const submitterRole = payload.data?.role || payload.role;
    const submitterStatus = payload.data?.status || payload.status;

    if (eventType === 'form.completed' || submitterStatus === 'completed') {
      if (submitterRole === 'Cabinet') {
        updates.signature_status = 'cabinet_signed';
        updates.cabinet_signed_at = now;
      } else if (submitterRole === 'Mandataire') {
        updates.signature_status = 'completed';
        updates.mandataire_signed_at = now;

        if (this.apiKey) {
          try {
            const subRes = await fetch(`${this.apiUrl}/submissions/${submissionId}`, { headers: this.headers() });
            if (subRes.ok) {
              const subData = await subRes.json();
              if (subData.combined_document_url) updates.pdf_signed_url = subData.combined_document_url;
              else if (Array.isArray(subData.documents) && subData.documents.length > 0) updates.pdf_signed_url = subData.documents[0].url;
            }
          } catch {}
        }
      }
    } else if (eventType === 'form.declined' || submitterStatus === 'declined') {
      updates.signature_status = 'declined';
    }

    if (Object.keys(updates).length > 0) {
      await sb.from('bordereaux').update(updates).eq('id', bordereau.id);
    }

    return { received: true, matched: true, bordereauId: bordereau.id, updates };
  }
}
