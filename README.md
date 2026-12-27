# النموذج التفاعلي لمنصة الحرم الجامعي الذكي (Smart Campus Platform)

نموذج واجهات تفاعلي كلاسيكي بلغة `HTML` و`CSS` و`JavaScript` مصمم وفق **المرجع المشترك لفريق الحرم الجامعي الذكي (الإصدار 1.0)** ومخرجات مسار المنصة والواجهات والصلاحيات (هيثم حميد الضبيبي).

## التحديث الخاص بالاستيراد الآلي والربط التفاعلي في Figma
تم تحويل جميع روابط القوائم الجانبية وتبويبات تطبيق الهاتف (`PWA`) وأزرار الأدوار في صفحة الدخول إلى روابط `<a href="?role=...&page=...">` حقيقية (بدون `#`) حتى تتعرّف عليها إضافة **`html.to.design`** في **Figma** وتستورد الصفحات المرتبطة وتربطها تفاعليًا تلقائيًا (`Automatic Linking`).

## الروابط المباشرة للاستيراد في Figma (`html.to.design`)
استبدل `BASE` برابط موقعك على GitHub Pages (مثال: `https://USER.github.io/smart-campus-ui/index.html`):
- صفحة الدخول (بها روابط الدخول للأدوار الستة): `BASE?page=/login`
- لوحة التحكم الرئيسية: `BASE?role=admin01&page=/dashboard`
- إدارة المستخدمين: `BASE?role=admin01&page=/admin/users`
- إدارة الصلاحيات والتفويضات: `BASE?role=admin01&page=/admin/roles`
- إدارة البطاقات: `BASE?role=admin01&page=/admin/cards`
- إدارة الأجهزة والتشخيص: `BASE?role=admin01&page=/devices`
- القاعة الذكية (`CLS-01`): `BASE?role=admin01&page=/units/classroom`
- المعمل الذكي (`LAB-01`): `BASE?role=safety01&page=/units/lab`
- وحدة المياه (`WTR-01`): `BASE?role=admin01&page=/units/water`
- وحدة المياه أثناء التسرب (`LOCKED_LEAK`): `BASE?role=admin01&page=/units/water&sim=leak`
- المعمل الذكي أثناء الدخان الحرج (`critical`): `BASE?role=safety01&page=/units/lab&sim=smoke`
- تطبيق الطالب (`PWA`): `BASE?role=student01&page=/stu/home`
- جدول الطالب بعد نقل القاعة إلى `RM-102`: `BASE?role=student01&page=/stu/schedule&sim=transfer`
- تطبيق المحاضر (التحكم المعطّل افتراضيًا): `BASE?role=lecturer01&page=/lec/room-control`
- اختبار رفض الرابط المباشر (`403`): `BASE?role=student01&page=/admin/users`
- اختبار حالات الشاشة عبر الرابط: أضف `&state=loading` أو `&state=empty` أو `&state=error` لأي رابط.
