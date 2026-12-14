/* FindIt social links footer. Edit ONLY the list below. */
/* To change a link: replace the URL between the quotes. */
/* To hide one: put // at the start of its line. */
var SOCIAL_LINKS = [
  { name: "Instagram", url: "https://www.instagram.com/findit_hitit/" },
  { name: "X", url: "https://x.com/findit_hitit" },
  { name: "Facebook", url: "https://www.facebook.com/findit.hitit" },
  { name: "WhatsApp", url: "https://wa.me/905369197737" },
  { name: "LinkedIn", url: "https://www.linkedin.com/company/findit-hitit" },
  { name: "YouTube", url: "https://www.youtube.com/@findit-hitit" }
];
/* ---- Do not edit below this line ---- */
(function () {
  var ICONS = {
    Instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/>',
    X: '<path d="M4 4l16 16M20 4L4 20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
    Facebook: '<path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.5V11H7v4h2.5v6H14v-6h3l.6-4H14V8.8c0-.5.3-.8 1-.8z" fill="currentColor"/>',
    WhatsApp: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.3 18.8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z" fill="currentColor"/>',
    LinkedIn: '<rect x="3" y="9" width="4" height="12" fill="currentColor"/><circle cx="5" cy="5" r="2.2" fill="currentColor"/><path d="M10 9h3.8v1.8c.6-1.2 2-2.1 3.8-2.1 3 0 3.9 2 3.9 4.7V21h-4v-6.2c0-1.4-.4-2.3-1.7-2.3-1.4 0-1.8 1-1.8 2.3V21h-4z" fill="currentColor"/>',
    YouTube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>'
  };
  var TXT = {
    en: { follow: "Follow and contact us", note: "Complaints, suggestions &amp; advertising inquiries" },
    tr: { follow: "Bizi takip edin ve ula\u015f\u0131n", note: "\u015eikayet, \u00f6neri ve reklam talepleri" }
  };
  var CONTACT_MAIL = "findit.tr.assistant@gmail.com";
  var css = ".fi-social{margin:0;padding:20px 16px 90px;background:#3b5272;text-align:center}" +
    ".fi-social-title{font-size:14px;font-weight:600;color:#fff;margin:0 0 14px}" +
    ".fi-social-row{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}" +
    ".fi-social a{display:flex;align-items:center;justify-content:center;width:46px;height:46px;border-radius:50%;background:var(--panel);border:1px solid var(--border);color:var(--text);transition:transform .15s,color .15s,border-color .15s}" +
    ".fi-social a:hover,.fi-social a:focus{color:var(--aqua);border-color:var(--aqua);transform:translateY(-2px)}" +
    ".fi-social svg{width:22px;height:22px}" +
    ".fi-social-copy{margin:16px 0 0;font-size:12px;color:var(--muted)}" +
    ".fi-social-mail{margin:16px 0 0;font-size:13px;color:var(--muted)}" +
    ".fi-social-mail span{display:block;margin:0 0 4px}" +
    ".fi-social-mail a:hover,.fi-social-mail a:focus{transform:none;border-color:transparent}" +
    ".fi-social-mail a{display:inline;width:auto;height:auto;padding:0;border:0;border-radius:0;background:none;color:var(--aqua);text-decoration:none;font-weight:600;word-break:break-word}" +
    ".fi-social-mail a:hover,.fi-social-mail a:focus{text-decoration:underline}";
  function lang() { return localStorage.getItem("fi-lang") === "tr" ? "tr" : "en"; }
  function build() {
    var host = document.querySelector(".main-shell") || document.body;
    var box = document.getElementById("fiSocial");
    if (!box) {
      var st = document.createElement("style");
      st.textContent = css;
      document.head.appendChild(st);
      box = document.createElement("footer");
      box.id = "fiSocial";
      box.className = "fi-social";
      host.appendChild(box);
    }
    var t = TXT[lang()];
    var h = '<p class="fi-social-title">' + t.follow + '</p><div class="fi-social-row">';
    for (var i = 0; i < SOCIAL_LINKS.length; i++) {
      var s = SOCIAL_LINKS[i];
      h += '<a href="' + s.url + '" target="_blank" rel="noopener noreferrer" aria-label="' + s.name + '" title="' + s.name + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[s.name] || "") + "</svg></a>";
    }
    h += "</div>";
    // The address the site is contacted at, in the language on screen.
    h += '<p class="fi-social-mail"><span>' + t.note + '</span><a href="mailto:' + CONTACT_MAIL + '">' + CONTACT_MAIL + "</a></p>";
    box.innerHTML = h;
  }
  build();
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#language")) setTimeout(build, 50);
  });
})();
