// The QR page: show the code and hand out the same PNG as a download. Kept in a
// file because the site's security policy does not allow inline scripts.
(function () {
  'use strict';
  var src = window.FI_QR_PNG;
  var img = document.getElementById('qrImg');
  if (img && src) img.src = src;
  var dl = document.getElementById('qrDownload');
  if (dl && src) { dl.href = src; dl.setAttribute('download', 'findit-qr.png'); }
  var b = document.getElementById('qrPrint');
  if (b) b.addEventListener('click', function () { window.print(); });
})();
