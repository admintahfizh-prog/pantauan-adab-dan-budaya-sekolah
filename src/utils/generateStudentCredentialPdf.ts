import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { StudentProfile, UserAccount, SchoolSettings } from '../types';

export interface CredentialCardData {
  student: StudentProfile;
  account?: UserAccount;
  schoolSettings?: SchoolSettings;
  appUrl?: string;
}

/**
 * Returns the effective web URL for the application
 */
export function getAppPortalUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    const origin = window.location.origin;
    if (origin && origin !== 'null' && !origin.includes('localhost:5173')) {
      return origin;
    }
  }
  return 'https://ais-pre-a4sjphpccfw3rcmu7ky43s-589502509541.asia-east1.run.app';
}

/**
 * Generates formatted WhatsApp message for sharing student credentials to parents
 */
export function formatStudentCredentialWaMessage(
  student: StudentProfile,
  account?: UserAccount,
  appUrl?: string
): string {
  const url = appUrl || getAppPortalUrl();
  const username = student.username || student.nis;
  const password = account?.password || student.nis || username;
  const nisDisplay = student.nis || '-';

  return `*INFORMASI AKUN LOGIN SISWA & ORANG TUA*
*SMP ISLAM AL AZHAR 21 SUKOHARJO*
_Sistem Pantauan Adab, Pembiasaan Ibadah & Prestasi_

Assalamu'alaikum Wr. Wb.
Yth. Bapak/Ibu Wali dari *${student.name}*,

Berikut kami sampaikan rincian akun login resmi untuk memantau ibadah harian, presensi, dan raport adab Ananda:

👤 *Nama Siswa:* ${student.name}
🏫 *Kelas:* ${student.kelas}
🆔 *NIS:* ${nisDisplay}
🔢 *NISN:* ${student.nisn || '-'}

🔐 *KREDENSIAL LOGIN APLIKASI:*
━━━━━━━━━━━━━━━━━━━━
🔑 *Username:* *${username}*
🔒 *Password:* *${password}*
━━━━━━━━━━━━━━━━━━━━
🌐 *Link Portal Aplikasi:*
${url}

📱 *Petunjuk Masuk:*
1. Buka link portal di atas melalui browser Chrome / Safari di HP.
2. Masukkan *Username* (${username}) dan *Password* (${password}).
3. Klik tombol *Masuk Sekarang*.

_Catatan: Harap simpan informasi akun ini dengan baik._
Terima kasih.
Wassalamu'alaikum Wr. Wb.
*SMP Islam Al Azhar 21 Sukoharjo*`;
}

/**
 * Draws a single student credential card onto a jsPDF instance.
 * Page format is A4 Portrait (210mm x 297mm).
 */
export async function drawStudentCredentialCard(
  pdf: jsPDF,
  data: CredentialCardData,
  pageIndex: number
) {
  if (pageIndex > 0) {
    pdf.addPage('a4', 'portrait');
  }

  const { student, account, schoolSettings } = data;
  const appUrl = data.appUrl || getAppPortalUrl();

  const username = student.username || student.nis;
  const password = account?.password || student.nis || username;
  const schoolName = (schoolSettings?.schoolName || 'SMP ISLAM AL AZHAR 21 SUKOHARJO').toUpperCase();
  const principalName = schoolSettings?.principalName || 'Muh. Saifuddin, S.Si.';
  const principalNik = schoolSettings?.principalNik || 'NIK. 02.03.0029';
  const coordName = schoolSettings?.coordinatorName || 'Nurhadi, S.Pd';
  const coordNik = schoolSettings?.coordinatorNik || 'NIK. 04. 0316';

  // 1. Decorative border around page
  pdf.setDrawColor(5, 150, 105); // emerald-600
  pdf.setLineWidth(1.2);
  pdf.rect(12, 12, 186, 273, 'S');

  pdf.setDrawColor(217, 119, 6); // amber-600
  pdf.setLineWidth(0.4);
  pdf.rect(13.5, 13.5, 183, 270, 'S');

  // 2. School Header (Kop Resmi)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(51, 65, 85); // slate-700
  pdf.text('YAYASAN PESANTREN ISLAM AL AZHAR', 105, 23, { align: 'center' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.setTextColor(4, 120, 87); // emerald-700
  pdf.text(schoolName, 105, 30, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139); // slate-500
  pdf.text(
    'Kompleks Masjid Raya Al Azhar Solo Baru, Kec. Grogol, Kab. Sukoharjo, Jawa Tengah',
    105,
    35,
    { align: 'center' }
  );
  pdf.text(
    'Website: smpialazhar21.sch.id · Telp: (0271) 620021 · WhatsApp Admin: 0812-2610-0700',
    105,
    39,
    { align: 'center' }
  );

  // Decorative double line below header
  pdf.setDrawColor(4, 120, 87);
  pdf.setLineWidth(1.2);
  pdf.line(18, 43, 192, 43);

  pdf.setDrawColor(217, 119, 6);
  pdf.setLineWidth(0.4);
  pdf.line(18, 44.5, 192, 44.5);

  // 3. Document Title Banner
  pdf.setFillColor(236, 253, 245); // emerald-50
  pdf.setDrawColor(16, 185, 129); // emerald-500
  pdf.setLineWidth(0.6);
  pdf.roundedRect(22, 49, 166, 16, 3, 3, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(6, 95, 70); // emerald-800
  pdf.text('KARTU INFORMASI AKUN LOGIN SISWA & ORANG TUA', 105, 56, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    'Sistem Pantauan Adab, Pembiasaan Ibadah Harian & Budaya Sekolah · Tahun Ajaran 2022/2023',
    105,
    61,
    { align: 'center' }
  );

  // 4. Student Identity Table Box
  pdf.setFillColor(248, 250, 252); // slate-50
  pdf.setDrawColor(203, 213, 225); // slate-300
  pdf.setLineWidth(0.4);
  pdf.roundedRect(20, 69, 170, 48, 2, 2, 'FD');

  // Header Box
  pdf.setFillColor(241, 245, 249);
  pdf.rect(20, 69, 170, 7, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(30, 41, 59);
  pdf.text('DATA IDENTITAS RESMI PESERTA DIDIK', 25, 74);

  // Left column: Student Details
  const startY = 82;
  const lineSpacing = 6.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Nama Lengkap', 25, startY);
  pdf.text('Nomor Induk Siswa (NIS)', 25, startY + lineSpacing);
  pdf.text('Nomor Induk Siswa Nasional', 25, startY + lineSpacing * 2);
  pdf.text('Kelas / Program Rombel', 25, startY + lineSpacing * 3);
  pdf.text('Halaqah & Musyrif Tahfizh', 25, startY + lineSpacing * 4);

  pdf.text(':', 72, startY);
  pdf.text(':', 72, startY + lineSpacing);
  pdf.text(':', 72, startY + lineSpacing * 2);
  pdf.text(':', 72, startY + lineSpacing * 3);
  pdf.text(':', 72, startY + lineSpacing * 4);

  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(15, 23, 42); // slate-900
  pdf.text(student.name, 76, startY);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(4, 120, 87); // emerald-700
  pdf.text(student.nis || '-', 76, startY + lineSpacing);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(student.nisn || '-', 76, startY + lineSpacing * 2);
  pdf.text(student.kelas || '-', 76, startY + lineSpacing * 3);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  const halaqahText = student.halaqah || `Halaqah Kelas ${student.kelas}`;
  pdf.text(halaqahText.length > 40 ? halaqahText.slice(0, 38) + '...' : halaqahText, 76, startY + lineSpacing * 4);

  // 5. Parent Details Box
  pdf.setFillColor(254, 252, 232); // yellow-50
  pdf.setDrawColor(253, 224, 71); // yellow-300
  pdf.setLineWidth(0.3);
  pdf.roundedRect(20, 121, 170, 16, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(133, 77, 14); // yellow-800
  pdf.text('DATA WALI MURID & WHATSAPP TERHUBUNG', 25, 126.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Nama Orang Tua / Wali: `, 25, 132);
  pdf.setFont('helvetica', 'bold');
  pdf.setTextColor(15, 23, 42);
  pdf.text(`${student.parentName || '-'}`, 60, 132);

  pdf.setFont('helvetica', 'normal');
  pdf.setTextColor(71, 85, 105);
  pdf.text(`No. WA Ortu: `, 125, 132);
  pdf.setFont('courier', 'bold');
  pdf.setTextColor(4, 120, 87);
  pdf.text(`${student.parentPhone || '-'}`, 147, 132);

  // 6. MAIN CREDENTIALS BOX (Kotak Username & Password Paling Menonjol)
  pdf.setFillColor(236, 253, 245); // emerald-50
  pdf.setDrawColor(5, 150, 105); // emerald-600
  pdf.setLineWidth(1);
  pdf.roundedRect(20, 142, 170, 52, 3, 3, 'FD');

  // Badge label
  pdf.setFillColor(5, 150, 105);
  pdf.roundedRect(20, 142, 170, 7.5, 3, 3, 'F');
  pdf.rect(20, 146, 170, 3.5, 'F'); // square bottom of rounded top
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text('KREDENSIAL RESMI AKSES LOGIN APLIKASI (BERBASIS NIS)', 105, 147.5, { align: 'center' });

  // Two white sub-boxes for Username and Password
  // 6a. Username Box
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(16, 185, 129);
  pdf.setLineWidth(0.6);
  pdf.roundedRect(26, 153, 76, 23, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(4, 120, 87);
  pdf.text('USERNAME / ID LOGIN SISWA:', 30, 158);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(15, 23, 42);
  pdf.text(username, 30, 166);

  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(6.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('(Gunakan nomor NIS siswa di atas)', 30, 172);

  // 6b. Password Box
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(16, 185, 129);
  pdf.setLineWidth(0.6);
  pdf.roundedRect(108, 153, 76, 23, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(4, 120, 87);
  pdf.text('KATA SANDI / PASSWORD:', 112, 158);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(13);
  pdf.setTextColor(15, 23, 42);
  pdf.text(password, 112, 166);

  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(6.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('(Sama persis dengan nomor NIS)', 112, 172);

  // Web portal address banner inside box
  pdf.setFillColor(241, 245, 249);
  pdf.roundedRect(26, 179, 158, 11, 1.5, 1.5, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('ALAMAT PORTAL:', 30, 186);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(3, 105, 161); // sky-700
  const urlDisplay = appUrl.length > 55 ? appUrl.slice(0, 53) + '...' : appUrl;
  pdf.text(urlDisplay, 58, 186);

  // 7. Instructions and QR Code Box
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.4);
  pdf.roundedRect(20, 198, 170, 46, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(30, 41, 59);
  pdf.text('PETUNJUK PRAKTIS CARA LOGIN:', 25, 204.5);

  const steps = [
    '1. Buka browser Google Chrome atau Safari pada smartphone (HP) atau laptop Anda.',
    `2. Ketikkan tautan portal web di atas atau scan QR Code yang tertera di samping.`,
    `3. Masukkan Username: ${username} dan Password: ${password}.`,
    '4. Klik tombol "Masuk Sekarang" untuk memantau checklist ibadah, presensi, & raport.',
  ];

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);

  let stepY = 211;
  steps.forEach((st) => {
    pdf.text(st, 25, stepY);
    stepY += 5.5;
  });

  // Generate real QR code on top right of the instructions box
  try {
    const qrDataUrl = await QRCode.toDataURL(appUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
    });
    pdf.addImage(qrDataUrl, 'PNG', 154, 201, 32, 32);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(4, 120, 87);
    pdf.text('SCAN QR UNTUK LOGIN', 170, 236, { align: 'center' });
  } catch {
    // Graceful fallback if QR generation has any issue
    pdf.setFillColor(241, 245, 249);
    pdf.rect(154, 201, 32, 32, 'F');
    pdf.setFontSize(6);
    pdf.text('Scan Portal', 170, 217, { align: 'center' });
  }

  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(7);
  pdf.setTextColor(180, 83, 9); // amber-700
  pdf.text(
    'Penting: Simpan kartu ini atau simpan fotonya di HP untuk memudahkan saat login kembali.',
    25,
    239
  );

  // 8. Signatures & Official School Validation
  const sigY = 252;
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Mengetahui,', 30, sigY);
  pdf.text('Koordinator Program Adab & Ibadah', 30, sigY + 4);

  pdf.text(`Sukoharjo, ${todayStr}`, 130, sigY);
  pdf.text('Kepala SMP Islam Al Azhar 21', 130, sigY + 4);

  // Names & NIK
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(coordName, 30, sigY + 22);
  pdf.text(principalName, 130, sigY + 22);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(coordNik, 30, sigY + 26);
  pdf.text(principalNik, 130, sigY + 26);
}

/**
 * Generates and downloads a single student credential PDF
 */
export async function downloadSingleStudentCredentialPdf(
  student: StudentProfile,
  account?: UserAccount,
  schoolSettings?: SchoolSettings
): Promise<boolean> {
  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    await drawStudentCredentialCard(
      pdf,
      {
        student,
        account,
        schoolSettings,
      },
      0
    );

    const cleanName = student.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const cleanNis = (student.nis || 'NIS').replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Kartu_Login_${cleanName}_${cleanNis}.pdf`;

    pdf.save(fileName);
    return true;
  } catch (err) {
    console.error('Failed to download single student credential PDF:', err);
    return false;
  }
}

/**
 * Generates and downloads bulk student credential cards (per class or all students)
 */
export async function downloadBulkStudentCredentialPdf(
  studentsList: StudentProfile[],
  accountsList: UserAccount[],
  schoolSettings?: SchoolSettings,
  fileName = 'Kartu_Login_Siswa_AlAzhar21.pdf'
): Promise<boolean> {
  if (!studentsList || studentsList.length === 0) return false;

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const accMap = new Map<string, UserAccount>();
    accountsList.forEach((a) => {
      if (a.studentId) accMap.set(a.studentId, a);
      if (a.username) accMap.set(a.username.toLowerCase(), a);
      if (a.nis) accMap.set(a.nis.toLowerCase(), a);
    });

    for (let i = 0; i < studentsList.length; i++) {
      const st = studentsList[i];
      const matchedAcc =
        accMap.get(st.id) ||
        accMap.get(st.username.toLowerCase()) ||
        (st.nis ? accMap.get(st.nis.toLowerCase()) : undefined);

      await drawStudentCredentialCard(
        pdf,
        {
          student: st,
          account: matchedAcc,
          schoolSettings,
        },
        i
      );
    }

    const cleanFileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    pdf.save(cleanFileName);
    return true;
  } catch (err) {
    console.error('Failed to download bulk student credential PDF:', err);
    return false;
  }
}
