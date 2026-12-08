import type { Cause, CommunityState, Organisation, Project, Volunteer } from './types'
export const CAUSES: Cause[] = ['Education','Digital literacy','Health','Environment','Disaster relief','Women and children','Elderly care','Animal welfare','Civic']
export const LANGUAGES = ['Hindi','English','Awadhi','Bhojpuri','Urdu','Braj']
export const SKILLS = ['Teaching','Digital literacy','First aid','Logistics','Design','Coding','Counselling','Video','Sign language','Animal care']
export const organisations: Organisation[] = [
  ['JanSathi Youth Collective','Lucknow','Youth club'],['Nayi Disha NSS Network','Kanpur','College NSS unit'],['Awadh Community Circle','Barabanki','Community association'],['Purvanchal Seva Forum','Gorakhpur','NGO'],['Ganga Neighbourhood Trust','Varanasi','Resident association'],['Saksham School Network','Bahraich','School group'],['Bundelkhand Saathi','Jhansi','Youth club'],['Braj Green Collective','Agra','Environment group'],['Sehat Sakhis Circle','Bareilly','Community health group'],['Open Hands India','Delhi','NGO'],
].map(([name,district,kind],i)=>({id:`org-${i+1}`,name,district,kind}))
const rows: [string,string,string,Cause,string,string[],string[],number][] = [
 ['Foundational reading camp','Bahraich','Kaiserganj', 'Education','Reading buddy',['Teaching'],['Hindi','Awadhi'],5],
 ['Safer UPI for women’s self-help groups','Barabanki','Fatehpur community hall','Digital literacy','Digital buddy',['Digital literacy'],['Hindi','Awadhi'],3],
 ['Cyber-fraud awareness for seniors','Lucknow','Aminabad library','Elderly care','Digital safety buddy',['Digital literacy'],['Hindi'],4],
 ['Sunday ghat clean-up','Varanasi','Assi Ghat','Environment','Clean-up coordinator',['Logistics'],['Hindi','Bhojpuri'],6],
 ['Magh Mela help and lost-and-found desk','Prayagraj','Public information pavilion','Civic','Help-desk volunteer',['Logistics'],['Hindi'],6],
 ['Flood-relief kit packing','Gorakhpur','Town hall','Disaster relief','Kit packing volunteer',['Logistics'],['Hindi','Bhojpuri'],5],
 ['Flood supply sorting at the public depot','Bahraich','Relief depot','Disaster relief','Supply sorter',['Logistics'],['Hindi','Awadhi'],4],
 ['Heatwave water and ORS stall','Kanpur','Nana Rao Park','Health','Stall volunteer',['First aid'],['Hindi'],4],
 ['Nutrition and anaemia awareness camp','Shravasti','Ikauna health centre','Health','Awareness buddy',['Counselling'],['Hindi','Awadhi'],3],
 ['Plant a tree, care for a season','Agra','Shahganj park','Environment','Sapling steward',['Logistics'],['Hindi','Braj'],5],
 ['Clean-air awareness in schools','Meerut','Government school hall','Environment','School activity volunteer',['Teaching','Design'],['Hindi'],3],
 ['Stubble smoke awareness posters','Ghaziabad','Loni community school','Environment','Poster designer',['Design'],['Hindi'],3],
 ['Class 10 maths and science board support','Sitapur','Online community room','Education','Maths buddy',['Teaching'],['Hindi','English'],4],
 ['English conversation club for girls','Ayodhya','Government girls school','Education','Conversation buddy',['Teaching'],['Hindi','English'],3],
 ['Blood donation camp coordination','Lucknow','Aliganj public clinic','Health','Registration volunteer',['Logistics','First aid'],['Hindi','Urdu'],4],
 ['First-time voter registration desk','Jhansi','Civil Lines library','Civic','Form support volunteer',['Digital literacy'],['Hindi'],3],
 ['Set up a village school library','Hardoi','Sandila school','Education','Library volunteer',['Teaching','Logistics'],['Hindi','Awadhi'],4],
 ['Scratch and Python club for children','Noida','Sector 62 library','Education','Coding buddy',['Coding'],['Hindi','English'],3],
 ['Menstrual hygiene awareness circle','Bareilly','Women’s centre','Women and children','Women’s health buddy',['Counselling'],['Hindi','Urdu'],3],
 ['Pension and health card help desk','Aligarh','Public service library','Elderly care','Digital form buddy',['Digital literacy'],['Hindi'],4],
 ['Know your drinking water','Banda','Public school courtyard','Health','Water awareness volunteer',['Teaching'],['Hindi'],3],
 ['Sign-language friendship day','Lucknow','Inclusive school hall','Education','Communication buddy',['Sign language'],['Hindi'],3],
 ['Animal shelter care day','Mathura','Community animal shelter','Animal welfare','Animal care buddy',['Animal care'],['Hindi','Braj'],4],
 ['Yamuna riverbank clean-up','Delhi','Public river park','Environment','Clean-up volunteer',['Logistics'],['Hindi'],5],
 ['Online homework support circle','Patna','Online community room','Education','Homework buddy',['Teaching'],['Hindi','Bhojpuri'],4],
 ['Online coding mentors for school clubs','Bengaluru','Online community room','Education','Coding mentor',['Coding'],['English','Hindi'],3],
 ['Women’s digital confidence desk','Lucknow','Aminabad library','Digital literacy','Digital buddy',['Digital literacy'],['Hindi','Urdu'],4],
 ['Bhojpuri reading and storytelling circle','Gorakhpur','District library','Education','Story buddy',['Teaching'],['Bhojpuri','Hindi'],3],
 ['Accessible park audit','Kanpur','Motijheel park','Civic','Access mapper',['Design','Video'],['Hindi'],3],
 ['School bag repair and reuse day','Prayagraj','NSS community hall','Environment','Repair day helper',['Logistics'],['Hindi'],4],
]
export const projects: Project[] = rows.map(([title,district,locality,cause,role,skills,languages,count],i)=>({
 id:`project-${i+1}`,title,cause,organisationId:`org-${i===1?3:i===0?6:i===18?9:i%10+1}`,district,locality,
 mode:[12,24,25].includes(i)?'online':'on-site',
 shifts:[0,1].map(n=>({id:`shift-${n+1}`,date:`2026-12-${13+(i%3)*7+n}`,start:'09:00',end:'12:00',hours:3})),
 roles:[{id:'role-1',name:role,count,skills,languages,minimumAge:[4,5,6,7,14,18].includes(i)?18:16,womenOnly:i===18,notes:'Work with the on-site organisation lead.'},...(i===1||i===7||i===14?[{id:'role-2',name:'First-aid lead',count:1,skills:['First aid'],languages:['Hindi'],minimumAge:18,womenOnly:false,notes:'First-aid training required; no medical procedures.'}]:[])],
 expectedHours:6,youthSafe:![4,5,6,7,14,18,22,23].includes(i),safety:['Meet at the public venue; organisation lead present.','Under-18s need guardian consent.',...(i===18?['Women-only roles explicitly marked by organiser.']:[])],status:'recruiting',description:`A small, practical ${cause.toLowerCase()} project with local neighbours in ${district}. All organisations and participant records in this demo are fictional.`,
}))
const districts=['Lucknow','Barabanki','Kanpur','Prayagraj','Varanasi','Gorakhpur','Agra','Meerut','Noida','Bareilly','Jhansi','Bahraich','Aligarh','Hardoi','Ayodhya']
const names=['Aarav Sharma','Aditi Verma','Ravi Yadav','Sneha Kapoor','Fatima Khan','Ananya Singh','Rohan Gupta','Pooja Mishra','Imran Ali','Kavya Tripathi','Vivek Kumar','Sana Ansari','Dev Patel','Meera Shukla','Arjun Tiwari','Nisha Maurya','Sahil Jain','Riya Pandey','Shivam Pal','Zoya Siddiqui']
export const volunteers: Volunteer[] = Array.from({length:60},(_,i)=>({
 id:`volunteer-${i+1}`,name:`${names[i%20]}${i>=20?` ${['II','III'][Math.floor(i/20)-1]}`:''}`,age:i%13===0?17:18+i%12,gender:i%2?'woman':'man',district:districts[i%15],locality:i%15===0?'Aminabad':'District centre',travelKm:30,
 languages:['Hindi',LANGUAGES[2+i%4],...(i%2?['English']:[])],skills:[SKILLS[i%10],SKILLS[(i+1)%10]],causes:[CAUSES[i%9]],availability:['2026-12-13','2026-12-14','2026-12-20','2026-12-21','2026-12-27','2026-12-28','2027-01-10','2027-01-11'],verified:i!==59,guardianConsent:i%26!==0,maskedId:'•••• •••• 4821',collegeId:i!==59,confirmedHours:(i%8)*6,
}))
// The verified demo volunteer has a useful public profile; identities are synthetic.
volunteers[0]={...volunteers[0],age:21,guardianConsent:true,skills:['Digital literacy','Teaching'],languages:['Hindi','English','Awadhi'],causes:['Digital literacy','Education','Elderly care']}
export const freshState = (): CommunityState => ({version:3,account:null,projects:structuredClone(projects),volunteers:structuredClone(volunteers),organisations:structuredClone(organisations),assignments:[],certificates:[{id:'SS-DEMO-2026',projectId:'project-3',volunteerId:'volunteer-2',organisationId:'org-3',hours:6,issuedAt:'2026-12-01'}],help:[],notices:[]})
