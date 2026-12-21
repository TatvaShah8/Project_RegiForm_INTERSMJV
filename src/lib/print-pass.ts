/**
 * Dedicated utility for printing and exporting the SMJV Youth Festival 2026 Accreditation ID Pass.
 * Generates an isolated, self-contained HTML document inside a hidden iframe.
 * Matches the current ID pass card design in both light and dark themes.
 */

export interface PassPrintData {
  name: string;
  grNo: string;
  branch: string;
  bloodGroup: string;
  age: string;
  gender: string;
  dob: string;
  mobile: string;
  email: string;
  college: string;
  course: string;
  year: string;
  role: string;
  division?: string;
  formType?: string;
  theme?: "light" | "dark";
  isVerified?: boolean;
  sports: string[];
  kit: string;
  jerseyNumber?: string;
  photo?: string | null;
  qr: string;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
}

function imageSource(value: string | null | undefined) {
  if (!value || !/^(https?:\/\/|data:image\/(?:png|jpeg|webp|svg\+xml)[;,]|\/(?!\/))/i.test(value)) return "";
  return escapeHtml(value);
}

export function printPassCard(input: PassPrintData) {
  const data = Object.fromEntries(
    Object.entries(input).map(([key, value]) => [key, typeof value === "string" ? escapeHtml(value) : value])
  ) as unknown as PassPrintData;
  data.sports = input.sports.map(escapeHtml);
  data.photo = imageSource(input.photo);
  data.qr = imageSource(input.qr);
  if (typeof window === "undefined") return;

  const isDark = data.theme === "dark";
  const divisionText = data.division || data.gender || data.role || "—";
  const hasSports = data.sports.length > 0;
  const sportsOrFormValue = hasSports
    ? data.sports.join(", ")
    : data.formType || data.role || "Participant";
  const kitValue = `${data.kit || "—"}${data.jerseyNumber ? ` (#${data.jerseyNumber})` : ""}`;
  const isDaimond = data.role === "Daimond" || data.formType?.startsWith("Diamond");

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.zIndex = "-9999";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    window.print();
    return;
  }

  const colors = isDark
    ? {
        cardBg: "#1b0e0f",
        cardBorder: "#3a2224",
        ink: "#ffffff",
        muted: "#9e8b8c",
        sub: "#b4a0a1",
        photoBg: "#2a1718",
        photoBorder: "#4a2e30",
        divider: "#362224",
        verifiedBg: "rgba(16, 185, 129, 0.2)",
        verifiedInk: "#6ee7b7",
        verifiedBorder: "rgba(16, 185, 129, 0.35)",
        pendingBg: "rgba(245, 158, 11, 0.2)",
        pendingInk: "#fcd34d",
        pendingBorder: "rgba(245, 158, 11, 0.35)",
        bloodBg: "rgba(239, 68, 68, 0.15)",
        bloodInk: "#fecaca",
        bloodBorder: "rgba(248, 113, 113, 0.3)",
        qrBorder: "#362224",
      }
    : {
        cardBg: "#faf4e8",
        cardBorder: "#e3d9cb",
        ink: "#1c1513",
        muted: "#6f625c",
        sub: "#6f625c",
        photoBg: "#f0e6d6",
        photoBorder: "#dfd4c4",
        divider: "#e3d9cb",
        verifiedBg: "rgba(5, 150, 105, 0.15)",
        verifiedInk: "#065f46",
        verifiedBorder: "rgba(5, 150, 105, 0.3)",
        pendingBg: "rgba(217, 119, 6, 0.15)",
        pendingInk: "#92400e",
        pendingBorder: "rgba(217, 119, 6, 0.3)",
        bloodBg: "rgba(220, 38, 38, 0.1)",
        bloodInk: "#b91c1c",
        bloodBorder: "rgba(220, 38, 38, 0.3)",
        qrBorder: "#e3d9cb",
      };

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>SMJV Youth Festival 2026 - Accreditation Pass - ${data.name || "Participant"}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 16px 0;
      background: #ffffff !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
    }
    .pass-container {
      width: 440px;
      max-width: 100%;
      border: 1.5px solid ${colors.cardBorder};
      border-radius: 18px;
      overflow: hidden;
      background: ${colors.cardBg};
      color: ${colors.ink};
      page-break-inside: avoid;
    }
    .pass-header {
      background: #901c20;
      padding: 13px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: #ffffff;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .header-logo {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.25);
      object-fit: cover;
      flex-shrink: 0;
    }
    .header-title {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 0.4px;
      margin: 0;
      text-transform: uppercase;
      color: #ffffff;
    }
    .header-division {
      font-size: 13px;
      font-weight: 700;
      color: #ffffff;
      flex-shrink: 0;
    }
    .pass-body {
      padding: 18px 20px;
    }
    .identity-row {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      margin-bottom: 14px;
    }
    .photo-wrapper {
      width: 82px;
      height: 82px;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid ${colors.photoBorder};
      background: ${colors.photoBg};
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: ${colors.muted};
    }
    .photo-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .identity-details {
      flex: 1;
      min-width: 0;
    }
    .student-name {
      font-size: 18px;
      font-weight: 800;
      color: ${colors.ink};
      margin: 0;
      line-height: 1.22;
      word-break: break-word;
    }
    .branch-sub {
      font-size: 13px;
      color: ${colors.sub};
      margin: 2px 0 6px 0;
    }
    .badge-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .badge {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 9999px;
      border: 1px solid transparent;
    }
    .badge-verified {
      background: ${colors.verifiedBg};
      color: ${colors.verifiedInk};
      border-color: ${colors.verifiedBorder};
    }
    .badge-pending {
      background: ${colors.pendingBg};
      color: ${colors.pendingInk};
      border-color: ${colors.pendingBorder};
    }
    .badge-blood {
      background: ${colors.bloodBg};
      color: ${colors.bloodInk};
      border-color: ${colors.bloodBorder};
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 16px;
      margin-bottom: 14px;
    }
    .meta-full {
      grid-column: span 2;
    }
    .meta-label {
      font-size: 10.5px;
      color: ${colors.muted};
      margin: 0;
      line-height: 1.2;
    }
    .meta-value {
      font-size: 13px;
      font-weight: 700;
      color: ${colors.ink};
      margin: 2px 0 0 0;
      line-height: 1.3;
      word-break: break-word;
    }
    .qr-section {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding-top: 4px;
    }
    .qr-box {
      background: #ffffff;
      border: 1px solid ${colors.qrBorder};
      border-radius: 14px;
      padding: 10px;
    }
    .qr-img {
      width: 220px;
      height: 220px;
      object-fit: contain;
      display: block;
    }
    .qr-caption {
      font-size: 10.5px;
      color: ${colors.muted};
      text-align: center;
      margin: 0;
    }
    .pass-footer {
      border-top: 1px solid ${colors.divider};
      padding: 11px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      color: ${colors.muted};
    }
  </style>
</head>
<body>
  <div class="pass-container">
    <div class="pass-header">
      <div class="header-left">
        <img src="/assets/inter-smjv-logo.jpg" alt="SMJV Youth Festival Logo" class="header-logo" onerror="this.style.display='none'" />
        <h1 class="header-title">SMJV YOUTH FESTIVAL 2026</h1>
      </div>
      <span class="header-division">${divisionText}</span>
    </div>

    <div class="pass-body">
      <div class="identity-row">
        <div class="photo-wrapper">
          ${
            data.photo
              ? `<img src="${data.photo}" alt="Portrait" class="photo-img" />`
              : `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0" stroke-linecap="round"/></svg>`
          }
        </div>
        <div class="identity-details">
          <h2 class="student-name">${data.name}</h2>
          <p class="branch-sub">${data.branch || "Vadodara"}</p>
          <div class="badge-row">
            <span class="badge ${data.isVerified ? "badge-verified" : "badge-pending"}">
              ${data.isVerified ? "✓ Verified" : "Pending Verification"}
            </span>
            ${data.bloodGroup && data.bloodGroup !== "—" ? `<span class="badge badge-blood">${data.bloodGroup}</span>` : ""}
          </div>
        </div>
      </div>

      <div class="meta-grid">
        <div>
          <p class="meta-label">${isDaimond ? "Role" : "GR number"}</p>
          <p class="meta-value">${isDaimond ? (data.formType || "Diamond") : (data.grNo || "—")}</p>
        </div>
        <div>
          <p class="meta-label">Division</p>
          <p class="meta-value">${divisionText}</p>
        </div>
        <div>
          <p class="meta-label">Age · DOB</p>
          <p class="meta-value">${data.age || "—"} · ${data.dob || "—"}</p>
        </div>
        <div>
          <p class="meta-label">Kit size</p>
          <p class="meta-value">${kitValue}</p>
        </div>
        <div>
          <p class="meta-label">${hasSports ? "Sports" : "Form type"}</p>
          <p class="meta-value">${sportsOrFormValue}</p>
        </div>
        <div>
          <p class="meta-label">Valid</p>
          <p class="meta-value">24–26 Dec 2026</p>
        </div>
        <div class="meta-full">
          <p class="meta-label">Contact</p>
          <p class="meta-value">+91 ${data.mobile || "—"} · ${data.email || "—"}</p>
        </div>
        <div class="meta-full">
          <p class="meta-label">${isDaimond ? "Professional info" : "College / Course"}</p>
          <p class="meta-value">${data.college || "—"}${data.course && data.course !== "—" ? ` · ${data.course} (${data.year || "—"})` : ""}</p>
        </div>
      </div>

      ${
        data.qr
          ? `<div class="qr-section">
              <div class="qr-box">
                <img src="${data.qr}" alt="Official Accreditation QR Code" class="qr-img" />
              </div>
              <p class="qr-caption">Scan for venue entry, meals, transport &amp; match check-in</p>
            </div>`
          : ""
      }
    </div>

    <div class="pass-footer">
      <span>SMJV Hostel Branch</span>
      <span>${data.branch || "Vadodara"}</span>
    </div>
  </div>
</body>
</html>`;

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (e) {
      console.error("Print error:", e);
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2500);
    }
  }, 300);
}
