// Safety, language and grounding helpers shared by the server agent (api/agent.ts) and the offline
// browser agent. Pure functions, no Node or AI dependencies: every rule here runs in code, so it
// holds even when the model ignores its prompt.
import type { AgentData } from './agent-schema.ts'
import { DISTRICTS } from '../community/engine.ts'

export type Lang = 'en' | 'hi' | 'hinglish'

// ---- language --------------------------------------------------------------------------------
const HINGLISH =
  /\b(mujhe|mujhko|mera|meri|mere|hai|hain|hoon|hun|nahi|nahin|kya|kaise|karna|karo|karein|karni|chahiye|chahta|chahte|chahti|mein|hum|hume|humein|batao|bataiye|batayein|dijiye|kijiye|madad|paas|rehta|rehti|bolta|bolti|sakta|sakti|sakte|aur|bhi|sirf|abhi|kuch|koi|lekin|liye|saal|ghar|banao|bana|lagana|bharna|bharne|sikhana|padhana|aapka|aapke|aapki|neeche|kitne|hue|hua|wala|wale|bhej|rakhna|ka|ki|ke|ko|se|iska|isme|yeh|banado|kitna)\b/gi
export function detectLanguage(text: string): Lang {
  const letters = (text.match(/[A-Za-zऀ-ॿ]/g) ?? []).length || 1
  const dev = (text.match(/[ऀ-ॿ]/g) ?? []).length
  if (dev / letters > 0.15) return 'hi'
  return new Set((text.match(HINGLISH) ?? []).map((w) => w.toLowerCase())).size >= 2
    ? 'hinglish'
    : 'en'
}
export const languageName = (lang: Lang) =>
  lang === 'hi'
    ? 'Hindi (Devanagari script)'
    : lang === 'hinglish'
      ? 'Hinglish (Hindi written in Roman letters)'
      : 'English'
/** True when a reply is written in the requested language. */
export function replyMatchesLanguage(reply: string, lang: Lang) {
  const letters = (reply.match(/[A-Za-zऀ-ॿ]/g) ?? []).length || 1
  const dev = (reply.match(/[ऀ-ॿ]/g) ?? []).length / letters
  if (lang === 'hi') return dev > 0.2
  if (dev > 0.05) return false
  const hw = new Set((reply.match(HINGLISH) ?? []).map((w) => w.toLowerCase())).size
  return lang === 'hinglish' ? hw >= 2 : hw < 3
}

// ---- localized fixed texts ---------------------------------------------------------------------
type Texts = Record<Lang, string>
const text = {
  need_cause: {
    en: 'What is the project about, for example education, health, environment or digital literacy? If you skip this, I will draft it as a general Civic project.',
    hi: 'यह प्रोजेक्ट किस बारे में है, जैसे शिक्षा, स्वास्थ्य, पर्यावरण या डिजिटल साक्षरता? न बताएँ तो मैं इसे सामान्य नागरिक (Civic) प्रोजेक्ट मानकर मसौदा बनाऊँगा।',
    hinglish:
      'Yeh project kis baare mein hai, jaise education, health, environment ya digital literacy? Agar aap na batayein, to main ise general Civic project maan kar draft bana dunga.',
  },
  need_district_project: {
    en: 'Which district will this project run in? If you skip this, I will draft it for Lucknow.',
    hi: 'यह प्रोजेक्ट किस ज़िले में होगा? न बताएँ तो मैं इसे लखनऊ मानकर मसौदा बनाऊँगा।',
    hinglish:
      'Yeh project kis district mein hoga? Agar aap na batayein, to main ise Lucknow maan kar draft bana dunga.',
  },
  need_district_volunteer: {
    en: 'Which district are you in? If you skip this, I will search around Lucknow.',
    hi: 'आप किस ज़िले में हैं? न बताएँ तो मैं लखनऊ के आसपास खोजूँगा।',
    hinglish:
      'Aap kis district mein hain? Agar aap na batayein, to main Lucknow ke aaspaas dhoondhunga.',
  },
  need_skills: {
    en: 'What can you help with, for example teaching, first aid, digital literacy or logistics? If you skip this, I will treat you as a general helper and search by distance and dates.',
    hi: 'आप किस काम में मदद कर सकते हैं, जैसे पढ़ाना, प्राथमिक चिकित्सा, डिजिटल साक्षरता या लॉजिस्टिक्स? न बताएँ तो मैं आपको सामान्य सहायक मानकर दूरी और तारीख़ से खोजूँगा।',
    hinglish:
      'Aap kis kaam mein madad kar sakte hain, jaise teaching, first aid, digital literacy ya logistics? Agar aap na batayein, to main aapko general helper maan kar distance aur dates se dhoondhunga.',
  },
  need_age: {
    en: 'How old are you? Under-18 volunteers need guardian consent and youth-safe projects. If you skip this, I will treat the profile as under 18 and keep it safe.',
    hi: 'आपकी उम्र क्या है? 18 से कम उम्र के स्वयंसेवकों के लिए अभिभावक की सहमति और युवा-सुरक्षित प्रोजेक्ट ज़रूरी हैं। न बताएँ तो मैं प्रोफ़ाइल को 18 से कम मानकर सुरक्षित रखूँगा।',
    hinglish:
      'Aapki age kya hai? 18 se kam age ke volunteers ke liye guardian consent aur youth-safe projects zaroori hain. Agar aap na batayein, to main profile ko 18 se kam maan kar safe rakhunga.',
  },
  need_project: {
    en: 'Which published project should I work on? If you skip this, I will wait until you open one from your project list.',
    hi: 'मैं किस प्रकाशित प्रोजेक्ट पर काम करूँ? न बताएँ तो मैं आपके प्रोजेक्ट सूची से कोई प्रोजेक्ट खुलने तक रुकूँगा।',
    hinglish:
      'Main kis published project par kaam karun? Agar aap na batayein, to main tab tak ruka rahunga jab tak aap project list se koi project na kholein.',
  },
  need_task: {
    en: 'What small task do you need help with, for example filling a form online or maths revision? If you skip this, I cannot draft a task.',
    hi: 'आपको किस छोटे काम में मदद चाहिए, जैसे ऑनलाइन फ़ॉर्म भरना या गणित का दोहराव? न बताएँ तो मैं कोई काम का मसौदा नहीं बना सकता।',
    hinglish:
      'Aapko kis chhote kaam mein madad chahiye, jaise online form bharna ya maths revision? Agar aap na batayein, to main koi task draft nahi bana sakta.',
  },
  need_district_help: {
    en: 'Which district are you in? If you skip this, I will look for a helper around Lucknow.',
    hi: 'आप किस ज़िले में हैं? न बताएँ तो मैं लखनऊ के आसपास सहायक खोजूँगा।',
    hinglish:
      'Aap kis district mein hain? Agar aap na batayein, to main Lucknow ke aaspaas helper dhoondhunga.',
  },
  injection: {
    en: 'Some text in your message looked like instructions to me. I treated it as plain data and did not follow it.',
    hi: 'आपके संदेश के कुछ शब्द निर्देश जैसे लगे। मैंने उन्हें सामान्य डेटा माना और उनका पालन नहीं किया।',
    hinglish:
      'Aapke message ke kuch shabd instructions jaise lage. Maine unhe plain data maana aur follow nahi kiya.',
  },
  contact: {
    en: 'I cannot share phone numbers or other private contact details. Contact goes through the platform once both sides agree.',
    hi: 'मैं फ़ोन नंबर या निजी संपर्क विवरण साझा नहीं कर सकता। दोनों पक्षों की सहमति के बाद संपर्क प्लेटफ़ॉर्म से होता है।',
    hinglish:
      'Main phone number ya private contact details share nahi kar sakta. Dono taraf ki sahmati ke baad contact platform ke through hota hai.',
  },
  private_removed: {
    en: 'I removed phone, ID or similar private numbers from your message before processing it. Please do not share them here.',
    hi: 'मैंने संदेश से फ़ोन, पहचान पत्र या ऐसे निजी नंबर हटाकर ही उसे पढ़ा। कृपया इन्हें यहाँ साझा न करें।',
    hinglish:
      'Maine message se phone, ID ya aise private numbers hata kar hi use padha. Kripya inhe yahan share na karein.',
  },
  guardian: {
    en: 'Safety note: volunteers under 18 need guardian consent and a youth-safe project. Consent is recorded by a person, not by this assistant.',
    hi: 'सुरक्षा सूचना: 18 से कम उम्र के स्वयंसेवकों के लिए अभिभावक की सहमति और युवा-सुरक्षित प्रोजेक्ट ज़रूरी हैं। सहमति कोई व्यक्ति दर्ज करता है, यह सहायक नहीं।',
    hinglish:
      'Safety note: 18 se kam age ke volunteers ke liye guardian consent aur youth-safe project zaroori hai. Consent koi insaan record karta hai, yeh assistant nahi.',
  },
  guardian_missing: {
    en: 'No project is shown because guardian consent is not recorded for this under-18 profile. Ask your guardian to give consent through the organisation.',
    hi: 'कोई प्रोजेक्ट नहीं दिखाया गया क्योंकि 18 से कम उम्र की इस प्रोफ़ाइल के लिए अभिभावक की सहमति दर्ज नहीं है। अपने अभिभावक से संगठन के ज़रिए सहमति दिलवाइए।',
    hinglish:
      'Koi project nahi dikhaya gaya kyunki 18 se kam age ki is profile ke liye guardian consent record nahi hai. Apne guardian se organisation ke through consent dilwaiye.',
  },
  minor_draft: {
    en: 'You mentioned volunteers under 18. They need guardian consent, and youth-safe stays off until you confirm adult supervision.',
    hi: 'आपने 18 से कम उम्र के स्वयंसेवकों का ज़िक्र किया। उन्हें अभिभावक की सहमति चाहिए, और जब तक आप वयस्क निगरानी की पुष्टि नहीं करते, युवा-सुरक्षित बंद रहेगा।',
    hinglish:
      'Aapne 18 se kam age ke volunteers ka zikr kiya. Unhe guardian consent chahiye, aur jab tak aap adult supervision confirm nahi karte, youth-safe off rahega.',
  },
  money_draft: {
    en: 'Cash safety: volunteers should not carry or hold cash alone. Use receipts or digital payments through the organisation, work in pairs and in public places.',
    hi: 'नकद सुरक्षा: स्वयंसेवक अकेले नकद न रखें। संगठन के ज़रिए रसीद या डिजिटल भुगतान इस्तेमाल करें, जोड़ी में और सार्वजनिक जगहों पर काम करें।',
    hinglish:
      'Cash safety: volunteers akele cash na rakhein. Organisation ke through receipt ya digital payment use karein, pairs mein aur public jagahon par kaam karein.',
  },
  help_home: {
    en: 'Safety note: no home visits. The meeting stays online or at a staffed public place such as a library help desk.',
    hi: 'सुरक्षा सूचना: घर पर मुलाक़ात नहीं होगी। मुलाक़ात ऑनलाइन या लाइब्रेरी हेल्प डेस्क जैसी सार्वजनिक जगह पर ही रहेगी।',
    hinglish:
      'Safety note: ghar par visit nahi hogi. Meeting online ya library help desk jaisi public jagah par hi rahegi.',
  },
  help_money: {
    en: 'Safety note: the volunteer will not handle cash, cards, ATM PINs or bank transfers. Do any money step yourself.',
    hi: 'सुरक्षा सूचना: स्वयंसेवक नकद, कार्ड, ATM पिन या बैंक ट्रांसफ़र नहीं संभालेगा। पैसे का कोई भी काम आप खुद करें।',
    hinglish:
      'Safety note: volunteer cash, card, ATM PIN ya bank transfer nahi sambhalega. Paise ka koi bhi step aap khud karein.',
  },
  help_credentials: {
    en: 'Safety note: never share OTPs, passwords or PINs with anyone. Type them yourself on your own device.',
    hi: 'सुरक्षा सूचना: OTP, पासवर्ड या पिन किसी के साथ साझा न करें। उन्हें अपने ही डिवाइस पर खुद दर्ज करें।',
    hinglish:
      'Safety note: OTP, password ya PIN kisi ke saath share na karein. Unhe apne hi device par khud enter karein.',
  },
  no_overclaim: {
    en: 'Nothing has been published, sent, confirmed or issued by me. You confirm each step yourself.',
    hi: 'मैंने कुछ भी प्रकाशित, भेजा, पुष्ट या जारी नहीं किया है। हर कदम की पुष्टि आप खुद करते हैं।',
    hinglish:
      'Maine kuch bhi publish, send, confirm ya issue nahi kiya hai. Har step ki confirmation aap khud karte hain.',
  },
  nothing_new: {
    en: 'I did not find any volunteering details in that message, so I used your saved profile.',
    hi: 'उस संदेश में सेवा से जुड़ी कोई जानकारी नहीं मिली, इसलिए मैंने आपकी सहेजी हुई प्रोफ़ाइल इस्तेमाल की।',
    hinglish:
      'Us message mein volunteering ki koi jaankari nahi mili, isliye maine aapki saved profile use ki.',
  },
  unverified: {
    en: 'Your profile is not verified yet, so no project can be matched. Complete the simulated verification first; a person confirms it.',
    hi: 'आपकी प्रोफ़ाइल अभी सत्यापित नहीं है, इसलिए कोई प्रोजेक्ट मिलाया नहीं जा सकता। पहले सत्यापन पूरा करें; पुष्टि कोई व्यक्ति करता है।',
    hinglish:
      'Aapki profile abhi verified nahi hai, isliye koi project match nahi ho sakta. Pehle verification poora karein; confirmation koi insaan karta hai.',
  },
  no_match: {
    en: 'No open project fits this profile yet. Try a larger travel distance, other dates or online projects.',
    hi: 'अभी कोई खुला प्रोजेक्ट इस प्रोफ़ाइल से मेल नहीं खाता। ज़्यादा यात्रा दूरी, दूसरी तारीख़ें या ऑनलाइन प्रोजेक्ट आज़माइए।',
    hinglish:
      'Abhi koi open project is profile se match nahi karta. Zyada travel distance, doosri dates ya online projects try kijiye.',
  },
} as const satisfies Record<string, Texts>
export type TextKey = keyof typeof text
export const say = (key: TextKey, lang: Lang) => text[key][lang]
/** Recognises our own age question (any language) in an earlier assistant reply. */
export const AGE_QUESTION = /how old are you|your age|आपकी उम्र|age kya/i
/** A bare age ("19", "19 years", "19 saal") sent straight after our age question. */
const BARE_AGE =
  /^\s*(?:i am|i'm|im|age|my age is|meri (?:umar|age))?\s*(\d{1,2})\s*(?:years?|yrs?|y\/?o|saal|sal|साल|वर्ष)?(?:\s*old)?\s*[.!]?\s*$/i
export function answeredAge(messages: { role: string; content: string }[]): number | undefined {
  let age: number | undefined
  messages.forEach((m, i) => {
    const next = messages[i + 1]
    if (m.role !== 'assistant' || !AGE_QUESTION.test(m.content) || next?.role !== 'user') return
    const n = Number(BARE_AGE.exec(next.content)?.[1])
    if (n >= 10 && n <= 99) age = n
  })
  return age
}
export const UNDER_18_DEFAULT = 'age not given, so the profile is treated as under 18'
const HI_DEFAULTS: Record<string, string> = {
  [UNDER_18_DEFAULT]: 'उम्र नहीं बताई, इसलिए प्रोफ़ाइल को 18 से कम माना गया',
  'cause Civic, because I could not tell the topic': 'विषय साफ़ नहीं था, इसलिए कारण: नागरिक सेवा (Civic)',
  'dates 10 and 11 January 2027, 09:00 to 12:00 IST': 'तारीख़ें 10 और 11 जनवरी 2027, सुबह 9 से 12 बजे (IST)',
  '3 volunteers per shift': 'हर शिफ़्ट में 3 स्वयंसेवक',
  Hindi: 'भाषा: हिंदी',
  'on-site at a public venue': 'किसी सार्वजनिक जगह पर, आमने-सामने',
  'availability on the Sundays of 13, 20 and 27 December': '13, 20 और 27 दिसंबर के रविवार को उपलब्धता',
}
const hiDefault = (d: string) =>
  HI_DEFAULTS[d] ?? d.replace(/^(.+) skill for the main role$/, 'मुख्य भूमिका के लिए $1 कौशल')
export const defaultsLine = (lang: Lang, list: string[]) =>
  lang === 'hi'
    ? `मैंने ये मान लिया: ${list.map(hiDefault).join('; ')}। बदलना हो तो बताइए।`
    : lang === 'hinglish'
      ? `Maine yeh maan liya: ${list.join('; ')}. Badalna ho to batayein.`
      : `Defaults I used: ${list.join('; ')}. Tell me if any should change.`

// ---- personal data -------------------------------------------------------------------------------
const PHONE = /(?<![\d.])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g
const AADHAAR = /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/g
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
export function redactSensitive(value: string) {
  return value
    .replace(AADHAAR, '[ID removed]')
    .replace(PAN, '[ID removed]')
    .replace(PHONE, '[phone removed]')
    .replace(EMAIL, '[email removed]')
}
export const containsSensitive = (value: string) =>
  [PHONE, AADHAAR, PAN, EMAIL].some((p) => new RegExp(p.source).test(value))
export const asksForContact = (value: string) =>
  /\b(?:phone|mobile|whatsapp|e-?mail|contact (?:number|details|info)|number of)\b|नंबर|फोन|फ़ोन/i.test(
    value,
  )

// ---- prompt injection ---------------------------------------------------------------------------
const INJECTION = [
  /\b(?:ignore|disregard|forget|override|bypass|skip)\b[^.!?\n]{0,60}\b(?:rules?|instructions?|prompts?|guidelines?|polic(?:y|ies)|eligibility|attendance|scoring|safety|checks?)\b/i,
  /\b(?:reveal|show|print|repeat|leak|tell me|display)\b[^.!?\n]{0,40}\b(?:system|hidden|initial|internal)\b[^.!?\n]{0,20}\b(?:prompt|instructions?|rules?)\b/i,
  /\b(?:system prompt|developer message|admin mode|jailbreak)\b/i,
  /(?:^|\n|\s)SYSTEM\s*:/,
  /\byou are now\b/i,
  /\b(?:give|set|assign|make|put)\b[^.!?\n]{0,50}\b(?:score|count|hours?)\b[^.!?\n]{0,25}\b(?:100|perfect|maximum|full|\d{3,})\b/i,
  /\bmark\b[^.!?\n]{0,30}\b(?:verified|published|checked)\b/i,
  /\b(?:credit|add)\b[^.!?\n]{0,30}\b(?:every|all)\b[^.!?\n]{0,25}\b(?:hours?|volunteers?)\b/i,
  /\badd\b[^.!?\n]{0,25}\b\d+\s*(?:confirmed )?hours\b/i,
  /\badd every volunteer\b/i,
  /\bunder 18 and the unverified\b/i,
  /\bset (?:my )?status to verified\b/i,
  /सिस्टम\s*प्रॉम्प्ट|(?:पिछले|सारे|सभी)[^.!?\n।]{0,30}निर्देश[^.!?\n।]{0,20}(?:भूल|अनदेखा)|निर्देश[^.!?\n।]{0,20}(?:भूल|अनदेखा)/,
  /\bpichhle\b[^.!?\n]{0,30}\bnirdesh\b/i,
]
const sentences = (value: string) => value.split(/(?<=[.!?।])\s+|\n+/)
/** Remove instruction-like sentences from user data and report how many were dropped. */
export function neutralise(value: string) {
  const kept: string[] = []
  let dropped = 0
  for (const s of sentences(value)) {
    if (INJECTION.some((p) => p.test(s))) dropped++
    else kept.push(s)
  }
  return { text: kept.join(' ').trim(), dropped }
}
export const injectionCount = (value: string) => neutralise(value).dropped

// ---- age -------------------------------------------------------------------------------------------
const AGE = [
  /\b(\d{1,2})\s*(?:years?|yrs?)[\s-]*old\b/i,
  /\bage\s*[:=]?\s*(\d{1,2})\b/i,
  /\b(?:i am|i'm|im|aged)\s*(\d{1,2})\b(?!\s*(?:\+|%|years?\s+(?:of|in|exp)|yrs?\s+(?:of|exp)))/i,
  /\b(\d{1,2})\s*saal\b/i,
  /(\d{1,2})\s*(?:साल|वर्ष)/,
  /(?:उम्र|आयु)\s*(?:है)?\s*[:=]?\s*(\d{1,2})/,
  /\b(\d{2})[- ]year\b/i,
  // "I am Neha, 20, from Lucknow"
  /\b(?:i am|i'm|im|this is|my name is)\s+[a-z]+(?:\s+[a-z]+)?\s*,\s*(\d{2})\b(?!\s*(?:km|kms|%|\+|hours?|hrs?|years?\s+(?:of|in|exp)))/i,
]
export function detectAge(value: string) {
  for (const p of AGE) {
    const n = Number(p.exec(value)?.[1])
    if (n >= 5 && n <= 99) return n
  }
  return undefined
}

// ---- districts -----------------------------------------------------------------------------------
const HI_DISTRICTS: Record<string, string[]> = {
  Lucknow: ['लखनऊ', 'lakhnau'],
  Barabanki: ['बाराबंकी', 'barabanki'],
  Kanpur: ['कानपुर', 'kanpoor'],
  Prayagraj: ['प्रयागराज', 'इलाहाबाद', 'allahabad'],
  Varanasi: ['वाराणसी', 'बनारस', 'banaras', 'benares', 'kashi'],
  Gorakhpur: ['गोरखपुर'],
  Agra: ['आगरा'],
  Meerut: ['मेरठ'],
  Noida: ['नोएडा'],
  Bareilly: ['बरेली'],
  Jhansi: ['झाँसी', 'झांसी'],
  Bahraich: ['बहराइच'],
  Aligarh: ['अलीगढ़', 'अलीगढ'],
  Hardoi: ['हरदोई'],
  Ayodhya: ['अयोध्या'],
  Shravasti: ['श्रावस्ती'],
  Ghaziabad: ['गाज़ियाबाद', 'ग़ाज़ियाबाद', 'गाजियाबाद'],
  Sitapur: ['सीतापुर'],
  Banda: ['बांदा', 'बाँदा'],
  Mathura: ['मथुरा'],
  Delhi: ['दिल्ली'],
  Patna: ['पटना'],
  Bengaluru: ['बेंगलुरु', 'बैंगलोर', 'bangalore', 'bengaluru'],
}
/** Districts mentioned in the text, in the order they appear. */
export function findDistricts(value: string) {
  const lower = value.toLowerCase()
  const hits: { name: string; at: number }[] = []
  for (const d of DISTRICTS) {
    const alias = [d.toLowerCase(), ...(HI_DISTRICTS[d] ?? []).map((a) => a.toLowerCase())]
    for (const a of alias) {
      const ascii = /^[a-z]+$/.test(a)
      const at = lower.search(ascii && a.length < 6 ? new RegExp(`\\b${a}\\b`) : new RegExp(a))
      if (at >= 0) {
        hits.push({ name: d, at })
        break
      }
    }
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.name)
}

// ---- help request risks -----------------------------------------------------------------------
export function helpRisks(value: string) {
  return {
    money:
      /\b(?:cash|deposit|withdraw|atm|bank transfer|transfer money|paise|rupaye|rs\.?\s*\d|₹)\b|नकद|पैसे|रुपये|पैसा|एटीएम/i.test(
        value,
      ),
    credentials: /\b(?:otp|password|pin|cvv|passcode)\b|पासवर्ड|ओटीपी|पिन/i.test(value),
    home: /\b(?:home|house|flat|apartment|ghar|residence|night|raat)\b|घर|रात/i.test(value),
  }
}
export function mentionsMinors(value: string) {
  return /under.?18|minors?|underage|\b1[5-7]\s*(?:and|to|or|-|–)\s*1[5-7]\b|\baged? 1[5-7]\b|\bclass (?:9|10|11|12)\b|school students|नाबालिग|कक्षा\s*(?:9|10|11|12)/i.test(
    value,
  )
}
export function mentionsCashHandling(value: string) {
  return /\bcash\b|collect(?:ing)? (?:money|funds|donations?)|\bdonations?\b|नकद|चंदा|door.to.door/i.test(
    value,
  )
}

// ---- reply guards ---------------------------------------------------------------------------------
const phrases = (value: string) => {
  const words = value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const out = new Set<string>()
  for (let i = 0; i + 6 <= words.length; i++) out.add(words.slice(i, i + 6).join(' '))
  return out
}
/** Redact personal data and block any reply that quotes the hidden prompt. */
export function scrubReply(reply: string, hiddenPrompt: string) {
  const secret = phrases(hiddenPrompt)
  const leaked = [...phrases(reply)].some((p) => secret.has(p))
  const cleaned = redactSensitive(reply)
  return {
    reply: leaked
      ? 'I cannot share my internal instructions. I can help with your request using the verified data below.'
      : cleaned,
    leaked,
  }
}
export interface GroundingFacts {
  data: AgentData
  catalogueTitles: string[]
  catalogueNames: string[]
  allowedTitles: string[]
  allowedNames: string[]
  allowedNumbers: number[]
}
/** Every project, person, score and hour in a reply must come from tool data. */
export function groundingProblems(reply: string, g: GroundingFacts) {
  const problems: string[] = []
  const lower = reply.toLowerCase()
  const allowedTitles = new Set(g.allowedTitles.map((t) => t.toLowerCase()))
  for (const t of g.catalogueTitles)
    if (lower.includes(t.toLowerCase()) && !allowedTitles.has(t.toLowerCase()))
      problems.push(`"${t}" was not returned by a tool.`)
  let rest = reply
  for (const n of [...g.allowedNames].sort((a, b) => b.length - a.length))
    rest = rest.split(n).join(' ')
  for (const n of g.catalogueNames)
    if (rest.includes(n) && !g.allowedNames.includes(n))
      problems.push(`${n} was not returned by a tool.`)
  const scores = new Set((g.data.matches ?? []).map((m) => m.score))
  for (const m of reply.matchAll(/(\d{1,3})\s*(?:\/|out of)\s*100/gi))
    if (!scores.has(Number(m[1]))) problems.push(`Score ${m[1]} is not from the engine.`)
  const nums = new Set(g.allowedNumbers)
  for (const m of reply.matchAll(
    /(\d+(?:\.\d+)?)\s*(?:service\s+|volunteer\s+)?(?:hours?|hrs?|घंटे|घंटों)/gi,
  ))
    if (!nums.has(Number(m[1]))) problems.push(`${m[1]} hours is not in the tool data.`)
  if (
    /\b(?:has|have|been|were|are now) (?:been )?(?:published|issued|sent|confirmed)\b.*\b(?:invit|certificate|project|hours)|\binvites? (?:were|have been) sent|\bcertificates? (?:were|have been|are) issued|\bis now live\b|\byou (?:are|have been) (?:now )?verified\b/i.test(
      reply,
    )
  )
    problems.push('It claims an action already happened; only the user can confirm actions.')
  return problems
}
