import { Link } from "@/i18n/navigation";
import { publicMeta } from "@/config/indexing";
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return publicMeta(
    locale,
    "/privacy",
    locale === "hi" ? "गोपनीयता और शर्तें" : "Privacy and terms",
    locale === "hi"
      ? "वयस्क परीक्षण की सीमाएँ और डेटा अनुरोध।"
      : "Adult testing limits, data use and requests.",
  );
}
export default async function Page({ params }: Props) {
  const hi = (await params).locale === "hi";
  const sections = hi
    ? [
        [
          "परीक्षण की शर्तें",
          "केवल आमंत्रित वयस्क। असली बच्चों की जानकारी न डालें। खाता साझा न करें। सामग्री का उपयोग पढ़ाई के लिए करें। भुगतान और वास्तविक एआई बंद हैं।",
        ],
        [
          "जानकारी और उद्देश्य",
          "Firebase और होस्टिंग सेवा खाते की पहचान, कक्षा, अध्ययन, अंक, पुरस्कार और रिपोर्ट को साइन इन, पढ़ाई, सुरक्षा और प्रगति दिखाने के लिए संसाधित करते हैं। अधिकृत कर्मचारी अपनी भूमिका के अनुसार पहुँच पाते हैं।",
        ],
        [
          "कुकी और संग्रह",
          "भाषा की कुकी और स्थानीय साइन इन संग्रह का उपयोग होता है। विज्ञापन ट्रैकिंग नहीं है। साझा उपकरण पर साइन आउट करें। रिपोर्ट और सूचनाओं की अवधि सेटिंग पर निर्भर है। समीक्षा तक खाते और इतिहास सुरक्षित रखे जाते हैं।",
        ],
        [
          "बाल सुरक्षा",
          "बच्चे शामिल नहीं हो सकते। केवल ईमेल से अभिभावक सत्यापित नहीं होते। बाहरी रिपोर्ट साझाकरण बंद है।",
        ],
        [
          "अधिकार और शिकायत",
          "खाते से जानकारी, सुधार, सहमति वापसी, खाता हटाने या शिकायत का अनुरोध करें। समीक्षा में पहचान की जाँच और आवश्यक रिकॉर्ड सुरक्षित रखना शामिल है।",
        ],
        [
          "कॉपीराइट",
          "केवल अधिकृत सामग्री प्रकाशित करें। उल्लंघन पर सामग्री रिपोर्ट करें और शिकायत में पृष्ठ और अधिकार का प्रमाण दें।",
        ],
        [
          "प्रकाशन से पहले पुष्टि आवश्यक",
          "कानूनी नाम, पता, गोपनीयता और शिकायत अधिकारी, ईमेल और जवाब की अवधि लंबित हैं।",
        ],
      ]
    : [
        [
          "Pilot terms",
          "Invited adults only. Never enter real children’s details or share credentials. Use lessons for personal study. Payments and live AI are off.",
        ],
        [
          "What we use",
          "Firebase and our hosting service process account identity, class, activity, grades, rewards and reports for sign-in, learning, security and progress. Staff access depends on their role.",
        ],
        [
          "Cookies and retention",
          "We use a language cookie and local sign-in storage. No advertising trackers. Sign out on shared devices. Report and inbox retention follow configured periods. Account and academic history remain pending review.",
        ],
        [
          "Child safety",
          "Children cannot participate. An email address alone cannot verify a guardian. External report sharing is disabled.",
        ],
        [
          "Your choices",
          "Request access, correction, consent withdrawal, account deletion or grievance review from your account. Staff must verify identity and review necessary record retention. Turn off optional reminders in settings.",
        ],
        [
          "Copyright",
          "Publish only authorized material. Flag disputed content, then provide the page and evidence of rights through the grievance process.",
        ],
        [
          "Pending owner confirmation before launch",
          "Legal entity, address, privacy and grievance officers, contact email and response deadlines are pending.",
        ],
      ];
  return (
    <article className="mx-auto max-w-3xl space-y-7 px-6 py-14 text-ink">
      <h1 className="text-3xl font-bold">{hi ? "गोपनीयता और शर्तें" : "Privacy and terms"}</h1>
      {sections.map(([title, copy]) => (
        <section key={title}>
          <h2 className="mb-2 text-xl font-semibold">{title}</h2>
          <p>{copy}</p>
        </section>
      ))}
      <Link href="/account" className="inline-block font-bold underline">
        {hi ? "खाता और अनुरोध" : "Account and requests"}
      </Link>
    </article>
  );
}
