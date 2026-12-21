import {publicMeta} from "@/config/indexing";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
export default function Premium() {
  const hi = useLocale() === "hi";
  return (
    <section className="mx-auto max-w-4xl space-y-8 px-5 py-14 text-ink">
      <p className="font-semibold text-brand">GyaniChacha · {hi ? "सदस्यता" : "Membership"}</p>
      <h1 className="font-display text-4xl font-bold">
        {hi ? "निःशुल्क सीखें, अपनी गति से" : "Learn for free, at your own pace"}
      </h1>
      <p>
        {hi
          ? "अभी केवल स्वीकृत वयस्क परीक्षक भाग ले सकते हैं। भुगतान और सदस्यता खरीद उपलब्ध नहीं हैं।"
          : "Staging is open only to approved adult testers. Payments and subscription purchases are unavailable."}
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {[
          [
            hi ? "अभी उपलब्ध" : "Available now",
            hi
              ? "निःशुल्क पाठ और अभ्यास जारी रखें। चुनी हुई सामग्री उपलब्धि या अर्जित GyaniCoins से खुल सकती है। इन अंकों का कोई नकद मूल्य नहीं है और इन्हें भेजा नहीं जा सकता।"
              : "Continue with free lessons and practice. Selected resources can open through achievements or earned GyaniCoins. These points have no cash value and cannot be transferred.",
          ],
          [
            hi ? "प्रीमियम की योजना" : "Planned for Premium",
            hi
              ? "भविष्य में सदस्यता से आपके पाठ्यक्रम के चुनिंदा पाठ, वीडियो, नोट्स और अतिरिक्त अभ्यास खुल सकेंगे।"
              : "A future membership may include selected lessons, videos, notes and additional practice in your curriculum.",
          ],
        ].map(([title, body]) => (
          <section
            key={title}
            className="space-y-3 rounded-2xl border border-border bg-brand-soft p-6"
          >
            <h2 className="font-display text-xl font-bold text-brand-strong">{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
      <p>
        {hi
          ? "एआई शिक्षक, अभिभावक रिपोर्ट, फ़ाइल अपलोड और प्रतियोगी परीक्षा की तैयारी भविष्य की योजनाएँ हैं।"
          : "AI tutoring, parent reports, file uploads and competitive exam preparation are future ideas. None are included today."}
      </p>
      <Link className="inline-block font-semibold text-brand underline" href="/">
        {hi ? "मुखपृष्ठ" : "Back to home"}
      </Link>
    </section>
  );
}

export async function generateMetadata({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;return publicMeta(locale,"/premium",locale==="hi"?"सदस्यता":"Membership",locale==="hi"?"सदस्यता की जानकारी। भुगतान बंद है।":"Learning access and membership options. Payments are disabled.")}
