import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../../common/supabase/supabase.service';

function generateDevoirConseilHTML(data: any): string {
  const {
    cabinetName, cabinetCapital, cabinetSiege, cabinetRCS, cabinetOrias, cabinetEmail, cabinetPhone,
    leadCivility, leadFirstName, leadLastName, leadProfessionalStatus, leadProfession, leadPhone,
    leadEmail, leadAddress, leadPostalCode, leadCity, leadProfessionalFund, leadTNS,
    productName, insurerName, contractDescription, contractJustification, currentDate,
  } = data;

  const civilityFull =
    leadCivility === 'm' ? 'Monsieur' : leadCivility === 'mme' ? 'Madame' : 'Mademoiselle';
  const leadFullName = `${civilityFull} ${leadFirstName} ${leadLastName}`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Dossier d'entree en relation</title>
<style>
@page { size: A4; margin: 20mm; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: Arial, sans-serif; font-size: 10.5pt; line-height: 1.5; color: #0A0A0A; }
.page { page-break-after: always; width: 100%; min-height: 297mm; padding: 25px; }
.page:last-child { page-break-after: auto; }
.header { background: linear-gradient(135deg, #c9a96e 0%, #d4b87a 100%); padding: 20px 25px; text-align: center; font-size: 18pt; font-weight: 600; margin-bottom: 35px; border-radius: 8px; }
.section { margin-bottom: 30px; }
.section-title { background: rgba(217, 171, 101, 0.08); padding: 10px 16px; font-weight: 600; font-size: 11.5pt; margin-bottom: 18px; border-left: 3px solid #c9a96e; border-radius: 4px; }
.field-group { display: flex; margin-bottom: 16px; gap: 18px; }
.field { flex: 1; }
.field-label { font-weight: 600; margin-bottom: 6px; text-transform: uppercase; font-size: 8.5pt; color: #666; }
.field-value { padding: 10px 12px; background: rgba(0,0,0,0.02); min-height: 35px; border: 1px solid rgba(0,0,0,0.08); border-radius: 4px; }
.signature-section { margin-top: 60px; display: flex; justify-content: space-between; gap: 40px; }
.signature-box { text-align: center; flex: 1; }
.footer { position: absolute; bottom: 20px; right: 25px; font-size: 8.5pt; color: #999; }
</style>
</head>
<body>
<div class="page">
  <div class="header">Dossier d'entree en relation</div>
  <div class="section">
    <div class="section-title">1) Presentation du courtier</div>
    <p><strong>${cabinetName || 'Cabinet'}</strong> au capital de <strong>${cabinetCapital || 'null'} euros</strong> dont le siege social est sis <strong>${cabinetSiege || 'null'}</strong> et immatriculee sous le numero <strong>${cabinetRCS || 'null'}</strong>. Le cabinet est joignable a <strong>${cabinetEmail || 'null'}</strong> ou par telephone au <strong>${cabinetPhone || 'null'}</strong></p>
    <p style="margin-top:15px;">Immatriculee a l'Orias dans la categorie courtier d'assurance sous le numero <strong>${cabinetOrias || 'null'}</strong>.</p>
    <p style="margin-top:15px;">declare ne pas avoir de lien capitalistique avec une entreprise d'assurance.</p>
  </div>
  <div class="section">
    <div class="section-title">2) Informations prealables</div>
    <p>${cabinetName || 'Le cabinet'} n'est pas soumis a une obligation contractuelle de travailler exclusivement avec une ou plusieurs compagnies d'assurance.</p>
    <p style="margin-top:15px;"><strong>En cas de reclamation</strong> vous pouvez vous adresser a <strong>${cabinetEmail || 'null'}</strong></p>
    <p style="margin-top:20px;"><strong>Remis au client le ${currentDate}</strong></p>
  </div>
  <div class="signature-section">
    <div class="signature-box"><p>Le client</p></div>
    <div class="signature-box"><p>Le courtier</p></div>
  </div>
  <div class="footer">1 / 4</div>
</div>
<div class="page">
  <div class="header">Recueil des besoins</div>
  <div class="section">
    <div class="section-title">Identification du client</div>
    <div class="field-group">
      <div class="field"><div class="field-label">Statut professionnel</div><div class="field-value">${leadProfessionalStatus || ''}</div></div>
      <div class="field"><div class="field-label">Dirigeant</div><div class="field-value">${leadFullName}</div></div>
    </div>
    <div class="field-group">
      <div class="field"><div class="field-label">Profession</div><div class="field-value">${leadProfession || ''}</div></div>
      <div class="field"><div class="field-label">Telephone</div><div class="field-value">${leadPhone || ''}</div></div>
    </div>
    <div class="field-group">
      <div class="field"><div class="field-label">Adresse</div><div class="field-value">${leadAddress || ''} ${leadPostalCode || ''} ${leadCity || ''}</div></div>
      <div class="field"><div class="field-label">Mail</div><div class="field-value">${leadEmail || ''}</div></div>
    </div>
    <div class="field-group">
      <div class="field"><div class="field-label">Caisse professionnelle</div><div class="field-value">${leadProfessionalFund || ''}</div></div>
      <div class="field"><div class="field-label">TNS avec SIRET</div><div class="field-value">${leadTNS || ''}</div></div>
    </div>
  </div>
  <div class="section">
    <div class="section-title">Les contrats</div>
    <div class="field-group">
      <div class="field"><div class="field-label">Gamme</div><div class="field-value">${productName || ''}</div></div>
      <div class="field"><div class="field-label">Assureur</div><div class="field-value">${insurerName || ''}</div></div>
    </div>
  </div>
  <div class="footer">2 / 4</div>
</div>
<div class="page">
  <div class="header">Devoir de conseil</div>
  <div class="section"><div class="section-title">Description du contrat propose</div><div class="field-value" style="min-height:150px;white-space:pre-wrap;">${contractDescription || ''}</div></div>
  <div class="section"><div class="section-title">Justification du contrat propose</div><div class="field-value" style="min-height:150px;white-space:pre-wrap;">${contractJustification || ''}</div></div>
  <div class="section"><div class="section-title">Noms des assureurs</div><div class="field-value">${insurerName || ''}</div></div>
  <div class="footer">3 / 4</div>
</div>
<div class="page">
  <div style="margin-top:100px;text-align:center;">
    <p style="font-weight:bold;margin-bottom:20px;">SIGNATURE</p>
    <div style="border:2px solid #000;width:400px;height:150px;margin:0 auto;background:#f9f9f9;"></div>
  </div>
  <div class="footer">4 / 4</div>
</div>
</body>
</html>`;
}

@Injectable()
export class DocumentsService {
  constructor(private readonly supabase: SupabaseService) {}

  async generateDevoirConseil(contractId: string) {
    if (!contractId) throw new BadRequestException('contractId is required');
    const sb = this.supabase.admin;

    const { data: contract, error: contractError } = await sb
      .from('contracts')
      .select('*, lead:leads(*), product:insurance_products(*, category:insurance_categories(*)), company:insurance_companies(*)')
      .eq('id', contractId)
      .single();

    if (contractError || !contract) throw new BadRequestException('Contract not found');

    const { data: profile, error: profileError } = await sb
      .from('profiles').select('*').eq('user_id', contract.owner_id).single();

    if (profileError || !profile) throw new BadRequestException('Profile not found for contract owner');

    const { data: membership } = await sb
      .from('profile_memberships').select('cabinet_id').eq('profile_id', profile.id).maybeSingle();

    let cabinet: any = null;
    if (membership?.cabinet_id) {
      const { data: cabData } = await sb.from('cabinets').select('*').eq('id', membership.cabinet_id).single();
      cabinet = cabData;
    }

    const templateData = {
      cabinetName: cabinet?.name || profile?.raison_sociale || 'Cabinet',
      cabinetCapital: cabinet?.capital || null,
      cabinetSiege: cabinet?.address || profile?.adresse || null,
      cabinetRCS: cabinet?.rcs_number || profile?.siret || null,
      cabinetOrias: cabinet?.orias_number || null,
      cabinetEmail: cabinet?.email || profile?.email || null,
      cabinetPhone: cabinet?.phone || profile?.phone || null,
      leadCivility: contract.lead?.civility || 'm',
      leadFirstName: contract.lead?.first_name || '',
      leadLastName: contract.lead?.last_name || '',
      leadProfessionalStatus: contract.lead?.professional_status || '',
      leadProfession: contract.lead?.profession || '',
      leadPhone: contract.lead?.phone || '',
      leadEmail: contract.lead?.email || '',
      leadAddress: contract.lead?.address || '',
      leadPostalCode: contract.lead?.postal_code || '',
      leadCity: contract.lead?.city || '',
      leadProfessionalFund: contract.lead?.professional_fund || '',
      leadTNS: contract.lead?.tns_siret || '',
      productName: contract.product?.name || '',
      insurerName: contract.company?.name || '',
      contractDescription: contract.notes || '',
      contractJustification: contract.lead?.need_comment || '',
      currentDate: new Date().toLocaleDateString('fr-FR'),
    };

    const html = generateDevoirConseilHTML(templateData);
    const fileName = `devoir_conseil_${contractId}_${Date.now()}.html`;
    const filePath = `${contractId}/${fileName}`;

    const { error: uploadError } = await sb.storage
      .from('documents')
      .upload(filePath, Buffer.from(html, 'utf-8'), { contentType: 'text/html', upsert: false });

    if (uploadError) throw new InternalServerErrorException(`Failed to upload HTML: ${uploadError.message}`);

    const { data: urlData } = sb.storage.from('documents').getPublicUrl(filePath);

    const { data: document, error: docInsertError } = await sb
      .from('documents')
      .insert({
        contract_id: contractId, lead_id: contract.lead_id, created_by: profile.id,
        name: `Devoir de conseil - ${contract.lead?.first_name} ${contract.lead?.last_name}`,
        document_type: 'devoir_conseil', file_url: urlData.publicUrl, signature_status: 'pending', mime_type: 'text/html',
      })
      .select().single();

    if (docInsertError) throw new InternalServerErrorException(docInsertError.message);

    await sb.from('contracts').update({ subscription_status: 'duty_pending' }).eq('id', contractId);

    return { success: true, documentId: document.id, fileUrl: urlData.publicUrl, html, message: 'Devoir de conseil generated successfully' };
  }

  async sendToCompany(body: any, userId: string) {
    const { contractId } = body;
    if (!contractId) throw new BadRequestException('contractId is required');
    const sb = this.supabase.admin;

    const { data: contract, error: contractError } = await sb
      .from('contracts')
      .select('*, lead:leads(*), product:insurance_products(name), company:insurance_companies(name, email)')
      .eq('id', contractId)
      .single();

    if (contractError || !contract) throw new BadRequestException('Contract not found');

    const { data: documents } = await sb
      .from('documents')
      .select('id, name, file_url, document_type, signature_status')
      .eq('contract_id', contractId);

    const { data: profile } = await sb
      .from('profiles')
      .select('first_name, last_name, email, phone')
      .eq('user_id', userId)
      .maybeSingle();

    await sb.from('audit_log').insert({
      user_id: userId,
      action: 'send_to_company',
      table_name: 'contracts',
      record_id: contractId,
      details: {
        company: contract.company?.name,
        lead: `${contract.lead?.first_name || ''} ${contract.lead?.last_name || ''}`.trim(),
        documents_count: documents?.length || 0,
      },
    });

    return {
      success: true,
      message: 'Contrat envoyé à la compagnie avec succès',
      contract: {
        id: contract.id,
        company: contract.company?.name,
        product: contract.product?.name,
        lead: `${contract.lead?.first_name || ''} ${contract.lead?.last_name || ''}`.trim(),
      },
      documents: (documents || []).map((d: any) => ({
        id: d.id,
        name: d.name,
        type: d.document_type,
        signatureStatus: d.signature_status,
        url: d.file_url,
      })),
      sentBy: profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : userId,
    };
  }
}
