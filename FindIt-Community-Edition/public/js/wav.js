// public/js/wav.js : turn a browser recording into a WAV the transcription can read.
// Chrome records audio/webm (Opus) and the transcription service does not accept that
// container, so a recording uploaded as-is comes back empty. The audio is decoded,
// mixed to one channel at 16 kHz and written as 16-bit PCM WAV before upload.
(function () {
  'use strict';

  function put(view, at, text) { for (var i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i)); }
  function base64(bytes) {
    var out = '', step = 0x8000;
    for (var i = 0; i < bytes.length; i += step) out += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    return btoa(out);
  }

  window.fiToWav = function (blob) {
    return blob.arrayBuffer().then(function (raw) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) throw new Error('no audio context');
      var ctx = new Ctx();
      var decoded = new Promise(function (resolve, reject) { ctx.decodeAudioData(raw, resolve, reject); });
      return decoded.then(function (audio) {
        try { ctx.close(); } catch (e) { /* already closed */ }
        var rate = 16000;
        var frames = Math.max(1, Math.round((audio.duration || 0) * rate));
        var Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        var rendered;
        if (Off) {
          var off = new Off(1, frames, rate);
          var src = off.createBufferSource();
          src.buffer = audio;
          src.connect(off.destination);
          src.start(0);
          rendered = off.startRendering();
        } else {
          rendered = Promise.resolve(audio);
        }
        return Promise.resolve(rendered).then(function (out) {
          var samples = (out && out.getChannelData) ? out.getChannelData(0) : audio.getChannelData(0);
          var n = samples.length;
          var bytes = new Uint8Array(44 + n * 2);
          var view = new DataView(bytes.buffer);
          put(view, 0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); put(view, 8, 'WAVE');
          put(view, 12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
          view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
          view.setUint16(32, 2, true); view.setUint16(34, 16, true);
          put(view, 36, 'data'); view.setUint32(40, n * 2, true);
          var at = 44;
          for (var i = 0; i < n; i++, at += 2) {
            var v = samples[i] < -1 ? -1 : samples[i] > 1 ? 1 : samples[i];
            view.setInt16(at, v < 0 ? v * 0x8000 : v * 0x7fff, true);
          }
          return { data: base64(bytes), mime: 'audio/wav' };
        });
      });
    });
  };
})();
