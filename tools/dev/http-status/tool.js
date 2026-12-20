import { el, icon, esc, toast, fmtInt } from '/js/core/ui.js';

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast('تم النسخ.', 'ok'), () => toast('تعذّر النسخ.', 'err'));
  }
}

const CODES = [
  [100, 'Continue', 'متابعة', 'استلم الخادم بداية الطلب وينتظر بقية البيانات.'],
  [101, 'Switching Protocols', 'تبديل البروتوكول', 'الخادم يوافق على تغيير البروتوكول حسب طلب العميل.'],
  [102, 'Processing', 'قيد المعالجة', 'الخادم بدأ المعالجة ولم ينتهِ بعد (WebDAV).'],
  [103, 'Early Hints', 'تلميحات مبكرة', 'إرسال ترويسات مبدئية قبل الاستجابة النهائية لتسريع تحميل الموارد.'],
  [200, 'OK', 'تم بنجاح', 'الطلب نجح والاستجابة تحتوي النتيجة المطلوبة.'],
  [201, 'Created', 'أُنشئ', 'تم إنشاء مورد جديد، ويُفضّل إرجاع رابطه في الترويسة Location.'],
  [202, 'Accepted', 'قُبل', 'الطلب مقبول للمعالجة لكنها لم تكتمل بعد.'],
  [203, 'Non-Authoritative Information', 'معلومات غير موثوقة المصدر', 'الاستجابة من وسيط وليست من الخادم الأصلي.'],
  [204, 'No Content', 'بلا محتوى', 'الطلب نجح ولا يوجد جسم استجابة.'],
  [205, 'Reset Content', 'إعادة تعيين المحتوى', 'على العميل تصفير النموذج أو العرض الحالي.'],
  [206, 'Partial Content', 'محتوى جزئي', 'إرجاع جزء من المورد بناءً على طلب نطاق Range.'],
  [207, 'Multi-Status', 'حالات متعددة', 'عدة نتائج لعدة موارد في استجابة واحدة (WebDAV).'],
  [208, 'Already Reported', 'مُبلَّغ مسبقًا', 'تجنّب تكرار الأعضاء في استجابات WebDAV المتعددة.'],
  [226, 'IM Used', 'استُخدم IM', 'الخادم أعاد تعديلات تفاضلية على المورد.'],
  [300, 'Multiple Choices', 'خيارات متعددة', 'أكثر من مورد محتمل، وعلى العميل اختيار واحد.'],
  [301, 'Moved Permanently', 'نُقل نهائيًا', 'العنوان تغيّر نهائيًا، ويُحدَّث الرابط المحفوظ.'],
  [302, 'Found', 'وُجد', 'تحويل مؤقت إلى عنوان آخر.'],
  [303, 'See Other', 'انظر غيرها', 'على العميل جلب العنوان الجديد بطلب GET.'],
  [304, 'Not Modified', 'لم يُعدَّل', 'المحتوى لم يتغيّر، فيُستخدم المخزّن مؤقتًا.'],
  [305, 'Use Proxy', 'استخدم وسيطًا', 'يلزم الوصول عبر وسيط محدّد (مهجور).'],
  [307, 'Temporary Redirect', 'تحويل مؤقت مع الحفاظ على الطريقة', 'تحويل مؤقت يحافظ على طريقة الطلب وجسمه.'],
  [308, 'Permanent Redirect', 'تحويل دائم مع الحفاظ على الطريقة', 'تحويل دائم يحافظ على طريقة الطلب وجسمه.'],
  [400, 'Bad Request', 'طلب غير صالح', 'صيغة الطلب خاطئة أو ناقصة ولا يمكن للخادم فهمه.'],
  [401, 'Unauthorized', 'غير مُصرَّح', 'يلزم تسجيل الدخول أو رمز وصول صالح.'],
  [402, 'Payment Required', 'الدفع مطلوب', 'محمي للاستخدام المستقبلي، ويُستعمل في بعض واجهات الدفع.'],
  [403, 'Forbidden', 'ممنوع', 'الخادم فهم الطلب لكنه يرفض تنفيذه لهذا المستخدم.'],
  [404, 'Not Found', 'غير موجود', 'المورد المطلوب غير موجود على هذا العنوان.'],
  [405, 'Method Not Allowed', 'الطريقة غير مسموحة', 'المسار موجود لكن طريقة الطلب غير مدعومة له.'],
  [406, 'Not Acceptable', 'غير مقبول', 'لا يمكن تلبية ترويسة Accept المطلوبة.'],
  [407, 'Proxy Authentication Required', 'يلزم مصادقة الوسيط', 'على العميل المصادقة مع الوسيط أولًا.'],
  [408, 'Request Timeout', 'انتهت مهلة الطلب', 'الخادم لم يستلم الطلب كاملًا في الوقت المحدد.'],
  [409, 'Conflict', 'تعارض', 'الطلب يتعارض مع حالة المورد الحالية، مثل تعديل متزامن.'],
  [410, 'Gone', 'ذهب نهائيًا', 'المورد كان موجودًا وحُذف ولن يعود.'],
  [411, 'Length Required', 'الطول مطلوب', 'يجب إرسال ترويسة Content-Length.'],
  [412, 'Precondition Failed', 'فشل شرط مسبق', 'شرط في الترويسات لم يتحقّق.'],
  [413, 'Payload Too Large', 'الحمولة كبيرة جدًا', 'جسم الطلب أكبر من الحد المسموح.'],
  [414, 'URI Too Long', 'الرابط طويل جدًا', 'طول العنوان يتجاوز ما يدعمه الخادم.'],
  [415, 'Unsupported Media Type', 'نوع المحتوى غير مدعوم', 'صيغة جسم الطلب غير مدعومة.'],
  [416, 'Range Not Satisfiable', 'النطاق غير متاح', 'نطاق البايتات المطلوب خارج حدود المورد.'],
  [417, 'Expectation Failed', 'توقّع فاشل', 'ترويسة Expect لا يمكن تلبيتها.'],
  [418, 'I\'m a Teapot', 'أنا إبريق شاي', 'كود مزاح من RFC 2324، يُستخدم أحيانًا كاختبار.'],
  [421, 'Misdirected Request', 'طلب في غير مكانه', 'الطلب أُرسل إلى خادم لا يستطيع الاستجابة له.'],
  [422, 'Unprocessable Content', 'محتوى غير قابل للمعالجة', 'الصيغة صحيحة لكن القيم غير منطقية، شائع في واجهات API.'],
  [423, 'Locked', 'مقفل', 'المورد مقفل مؤقتًا (WebDAV).'],
  [424, 'Failed Dependency', 'تبعية فاشلة', 'فشل الطلب بسبب فشل طلب آخر يعتمد عليه.'],
  [425, 'Too Early', 'مبكر جدًا', 'الطلب قد يُعاد إرساله لاحقًا لتجنّب هجوم تكرار.'],
  [426, 'Upgrade Required', 'الترقية مطلوبة', 'على العميل استخدام بروتوكول أحدث.'],
  [428, 'Precondition Required', 'شرط مسبق مطلوب', 'الخادم يطلب ترويسة شرط لتجنّب تعديل متعارض.'],
  [429, 'Too Many Requests', 'طلبات كثيرة جدًا', 'تم تجاوز حدّ المعدّل، وعادة تُرفق مدة الانتظار.'],
  [431, 'Request Header Fields Too Large', 'ترويسات كبيرة جدًا', 'ترويسات الطلب أكبر من الحد المسموح.'],
  [451, 'Unavailable For Legal Reasons', 'غير متاح لأسباب قانونية', 'المحتوى محجوب بسبب قانوني.'],
  [500, 'Internal Server Error', 'خطأ داخلي في الخادم', 'خطأ غير متوقع في الخادم أثناء تنفيذ الطلب.'],
  [501, 'Not Implemented', 'غير مُنفَّذ', 'الخادم لا يدعم الوظيفة المطلوبة.'],
  [502, 'Bad Gateway', 'بوابة سيئة', 'وسيط استلم ردًّا غير صالح من خادم أعلى.'],
  [503, 'Service Unavailable', 'الخدمة غير متاحة', 'الخادم غير جاهز مؤقتًا، غالبًا بسبب الحمل أو الصيانة.'],
  [504, 'Gateway Timeout', 'انتهت مهلة البوابة', 'الوسيط لم يستلم ردًّا في الوقت المحدد.'],
  [505, 'HTTP Version Not Supported', 'إصدار HTTP غير مدعوم', 'الخادم لا يدعم إصدار البروتوكول المطلوب.'],
  [506, 'Variant Also Negotiates', 'تنازع النسخ', 'خطأ إعداد في التفاوض على المحتوى.'],
  [507, 'Insufficient Storage', 'مساحة غير كافية', 'الخادم لا يستطيع تخزين ما يلزم لإكمال الطلب.'],
  [508, 'Loop Detected', 'حلقة مكتشفة', 'دوران لا نهائي أثناء معالجة الطلب (WebDAV).'],
  [510, 'Not Extended', 'غير ممتد', 'مطلوب امتدادات إضافية للطلب.'],
  [511, 'Network Authentication Required', 'يلزم مصادقة الشبكة', 'على المستخدم تسجيل الدخول إلى الشبكة، كما في شبكات المقاهي.'],
];

const CLASSES = [
  ['all', 'الكل'],
  ['1', '١xx معلومات'],
  ['2', '٢xx نجاح'],
  ['3', '٣xx تحويل'],
  ['4', '٤xx خطأ العميل'],
  ['5', '٥xx خطأ الخادم'],
];

const CLASS_COLOR = { 1: '#8fb8ff', 2: '#a8e05f', 3: '#e9c98b', 4: '#ffb27a', 5: '#ff7a7a' };

export default {
  mount(ws) {
    ws.appendChild(el(`
      <section class="panel">
        <div class="panel-title"><span class="step">١</span> ابحث</div>
        <div class="field">
          <input type="search" id="q" placeholder="اكتب رقم الكود أو كلمة: 404، خطأ، تحويل…">
        </div>
        <div class="seg" id="cls"></div>
        <div class="kv" id="count" style="margin-top:14px"></div>
        <div id="list" style="margin-top:12px"></div>
      </section>`));

    const $ = (s) => ws.querySelector(s);
    const list = $('#list'), count = $('#count'), q = $('#q');
    let cls = 'all';

    CLASSES.forEach(([id, label]) => {
      const b = el(`<button data-c="${id}" class="${id === 'all' ? 'is-active' : ''}">${label}</button>`);
      b.onclick = () => {
        cls = id;
        ws.querySelectorAll('#cls button').forEach((x) => x.classList.toggle('is-active', x.dataset.c === id));
        render();
      };
      $('#cls').appendChild(b);
    });

    function render() {
      const term = q.value.trim().toLowerCase();
      const rows = CODES.filter(([code, en, ar, desc]) => {
        if (cls !== 'all' && String(code)[0] !== cls) return false;
        if (!term) return true;
        return String(code).includes(term) || ar.includes(term) || en.toLowerCase().includes(term) || desc.includes(term);
      });
      count.innerHTML = `<span>النتائج: <b>${fmtInt(rows.length)}</b> من ${fmtInt(CODES.length)}</span>`;
      list.replaceChildren();
      if (!rows.length) {
        list.appendChild(el('<div class="empty"><strong>لا نتائج</strong>جرّب رقمًا مثل 404 أو كلمة مثل «تحويل».</div>'));
        return;
      }
      rows.forEach(([code, en, ar, desc]) => {
        const color = CLASS_COLOR[String(code)[0]] || '#9db0a9';
        const row = el(`
          <div class="frow" style="margin-bottom:8px;align-items:flex-start;cursor:pointer">
            <span style="font-family:ui-monospace,monospace;font-weight:700;font-size:15px;color:${color};min-width:44px" dir="ltr">${code}</span>
            <div class="f-main">
              <div class="f-name" style="font-size:14.5px">${esc(ar)} <span class="dim" dir="ltr" style="font-size:12px;font-family:ui-monospace,monospace">${esc(en)}</span></div>
              <div class="f-meta" style="margin-top:4px;line-height:1.7"><span>${esc(desc)}</span></div>
            </div>
            <div class="f-actions"><button class="btn btn-ghost btn-sm" type="button">نسخ</button></div>
          </div>`);
        row.querySelector('button').onclick = () => copyText(String(code));
        list.appendChild(row);
      });
    }

    q.addEventListener('input', render);
    render();
  },
};
