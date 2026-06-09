import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { Bordereau, BordereauLineItem } from "@/lib/validations/bordereau";

interface Profile {
  siret: string | null;
  first_name: string | null;
  last_name: string | null;
  adresse: string | null;
}

interface BordereauWithLineItems extends Bordereau {
  line_items: BordereauLineItem[];
}

// Fonction utilitaire pour formater les dates
const formatDate = (dateString: string | null): string => {
  if (!dateString) return "-";
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

// Fonction utilitaire pour formater les montants
const formatAmount = (amount: number | null): string => {
  if (amount === null || amount === undefined) return "0.00";
  return amount.toFixed(2);
};

export const generateBordereauPDF = async (
  bordereau: BordereauWithLineItems,
  profile: Profile
): Promise<Blob> => {
  try {
    // Créer un nouveau document PDF
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // Ajouter une page A4
    let page = pdfDoc.addPage([595, 842]); // A4 en points (595x842)
    const { width, height } = page.getSize();
    let y = height - 50; // Commencer du haut

    // ============================================================================
    // HEADER: Titre et informations du bordereau
    // ============================================================================

    // Titre principal
    page.drawText("Bordereau de relevé des commissions", {
      x: 50,
      y,
      size: 14,
      font: fontBold,
      color: rgb(0, 0, 0),
    });

    y -= 20;

    // Date de fin de période
    const periodEndDate = new Date(bordereau.period_end);
    page.drawText(`au ${formatDate(bordereau.period_end)}`, {
      x: 50,
      y,
      size: 12,
      font,
      color: rgb(0, 0, 0),
    });

    y -= 30;

    // ============================================================================
    // Informations de l'intermédiaire
    // ============================================================================

    // SIRET
    if (profile.siret) {
      page.drawText(`SIRET : ${profile.siret}`, {
        x: 50,
        y,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });
      y -= 15;
    }

    // Nom et prénom
    const fullName = `${profile.first_name || ""} ${profile.last_name || ""}`.trim();
    if (fullName) {
      page.drawText(`Prénom - Nom : ${fullName}`, {
        x: 50,
        y,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });
      y -= 15;
    }

    // Adresse
    if (profile.adresse) {
      page.drawText(`Adresse : ${profile.adresse}`, {
        x: 50,
        y,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });
      y -= 15;
    }

    y -= 20; // Espace supplémentaire

    // ============================================================================
    // TABLE: Headers
    // ============================================================================

    const headers = [
      "N°",
      "D.Sig",
      "D.Effet",
      "Police",
      "Cie",
      "Client",
      "Base HT",
      "HT/An",
      "Taux",
      "Comm",
    ];

    // Total disponible: 495 points (595 - marges 100)
    // Colonnes optimisées pour tenir sur la page
    const colWidths = [20, 50, 50, 55, 50, 75, 45, 45, 35, 45];
    let x = 50;

    // Dessiner les headers
    headers.forEach((header, i) => {
      page.drawText(header, {
        x,
        y,
        size: 8,
        font: fontBold,
        color: rgb(0, 0, 0),
      });
      x += colWidths[i];
    });

    // Ligne de séparation sous les headers
    page.drawLine({
      start: { x: 50, y: y - 5 },
      end: { x: width - 50, y: y - 5 },
      thickness: 0.5,
      color: rgb(0, 0, 0),
    });

    y -= 20;

    // ============================================================================
    // TABLE: Rows (Line Items)
    // ============================================================================

    bordereau.line_items.forEach((item, index) => {
      // Vérifier s'il faut une nouvelle page
      if (y < 150) {
        page = pdfDoc.addPage([595, 842]);
        y = height - 50;
      }

      x = 50;

      const row = [
        (index + 1).toString(),
        formatDate(item.date_signature),
        formatDate(item.date_effet),
        item.police_number || "-",
        item.company_name || "-",
        item.client_name || "-",
        formatAmount(item.base_ht),
        formatAmount(item.base_ht_annuelle),
        `${formatAmount(item.commission_rate)}%`,
        formatAmount(item.commission_amount),
      ];

      row.forEach((cell, i) => {
        // Tronquer le texte si trop long selon la colonne
        let displayText = cell;
        let maxLength = 20; // Par défaut

        if (i === 3) {
          // Police: max 8 caractères
          maxLength = 8;
        } else if (i === 4) {
          // Compagnie: max 7 caractères
          maxLength = 7;
        } else if (i === 5) {
          // Client: max 11 caractères
          maxLength = 11;
        }

        if (cell.length > maxLength) {
          displayText = cell.substring(0, maxLength - 1) + ".";
        }

        page.drawText(displayText, {
          x,
          y,
          size: 7,
          font,
          color: rgb(0, 0, 0),
        });
        x += colWidths[i];
      });

      y -= 12; // Hauteur de ligne
    });

    // ============================================================================
    // FOOTER: Total et attestation
    // ============================================================================

    y -= 20;

    // Ligne de séparation avant le total
    page.drawLine({
      start: { x: 50, y },
      end: { x: width - 50, y },
      thickness: 0.5,
      color: rgb(0, 0, 0),
    });

    y -= 20;

    // Total des commissions
    page.drawText(
      `Total Commissions : ${formatAmount(bordereau.total_commission)} Euros`,
      {
        x: width - 220,
        y,
        size: 11,
        font: fontBold,
        color: rgb(0, 0, 0),
      }
    );

    y -= 40;

    // Attestation
    page.drawText("J'atteste percevoir ce montant dans le cadre de mon activité", {
      x: 50,
      y,
      size: 9,
      font,
      color: rgb(0, 0, 0),
    });

    y -= 12;

    page.drawText("de mandataire d'intermédiaire d'assurance indépendant.", {
      x: 50,
      y,
      size: 9,
      font,
      color: rgb(0, 0, 0),
    });

    y -= 30;

    // Date et signature
    page.drawText("Date et signature", {
      x: 50,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0, 0, 0),
    });

    // Rectangle pour la signature (optionnel)
    page.drawRectangle({
      x: 50,
      y: y - 60,
      width: 150,
      height: 50,
      borderColor: rgb(0.7, 0.7, 0.7),
      borderWidth: 0.5,
    });

    // ============================================================================
    // Sauvegarder le PDF
    // ============================================================================

    const pdfBytes = await pdfDoc.save();
    return new Blob([pdfBytes], { type: "application/pdf" });
  } catch (error) {
    console.error("Erreur lors de la génération du PDF:", error);
    throw new Error("Impossible de générer le PDF du bordereau");
  }
};
