import { el, icon } from '/js/core/ui.js';

const COMMON = ['123456','password','123456789','12345678','12345','qwerty','1234567','111111','1234567890','123123','abc123','1234','password1','iloveyou','1q2w3e4r','000000','qwerty123','zaq12wsx','dragon','sunshine','letmein','654321','monkey','1qaz2wsx','123321','qwertyuiop','superman','asdfghjkl','welcome','admin','123456a','passw0rd','football','baseball','princess','shadow','master','michael','jennifer','trustno1','sunshine1','iloveyou1','adawat','broo','ahmad','mohammed','12341234','11223344','qwerty12','zxcvbnm','asdf1234'];

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> كلمة المرور</div>
        <div class="field">
          <input type="text" id="pw" placeholder="اكتب كلمة المرور…" autocomplete="off" spellcheck="false" dir="ltr" style="font-family:ui-monospace,monospace">
          <span class="hint">الفحص يجري محليًا: بصمة SHA-1 + قائمة كلمات شائعة مدمجة. لا يخرج شيء من جهازك.</span>
        </div>
        <div class="actions"><button class="btn btn-primary" id="go">${icon('shield', 18)} افحص</button></div>
        <div class="out-host" style="margin-top:16px"></div>
        <div class="notice" style="margin-top:14px">فحص «كلمة المرور المسرّبة» الحقيقي يعتمد على قاعدة Have I Been Pwned عبر k-anonymity، وهذا يحتاج اتصالًا بالشبكة. لذلك هذا الفحص محلي بالكامل: بصمة SHA-1 تُحسب هنا، ويُقارَن النص بقائمة أشهر الكلمات.</div>
      </section>`));

    ws.querySelector('#go').onclick = async () => {
      const pw = ws.querySelector('#pw').value;
      const out = ws.querySelector('.out-host');
      if (!pw) { out.innerHTML = '<div class="notice">اكتب كلمة المرور أولًا.</div>'; return; }
      const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(pw));
      const h = hex(digest).toUpperCase();
      const known = COMMON.includes(pw.toLowerCase());
      const weak = pw.length < 10 || /^[0-9]+$/.test(pw);
      const verdict = known ? ['خطر', '#ff7a7a', 'هذه الكلمة من أشهر كلمات المرور المسرّبة — غيّرها فورًا.'] : weak ? ['ضعيفة', '#e9c98b', 'ليست في القائمة، لكن طولها أو تركيبها ضعيف.'] : ['لا مشكلة معروفة', '#a9f4e4', 'ليست في قائمة الكلمات الشائعة المدمجة، وتركيبها مقبول.'];
      out.innerHTML = `
        <div class="result">
          <div class="r-head" style="color:${verdict[1]}">${icon(known ? 'x' : 'check', 17)} ${verdict[0]}</div>
          <div class="r-stats"><span>بصمة SHA-1: <b dir="ltr" style="font-family:ui-monospace,monospace;font-size:12px">${h}</b></span></div>
          <div class="notice" style="margin:0">${verdict[2]}</div>
        </div>`;
    };
  },
};
