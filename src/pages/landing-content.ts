// Landing page er sob lekha ekhane. Text bodlate shudhu ei file edit korun.
export const nav = [["Features", "/#features"], ["How it works", "/#start"], ["Reviews", "/#reviews"], ["FAQ", "/faq"]] as const;

export const roles = [
  { name: "Owner", note: "Sees the whole school and decides who can do what.", menu: ["Students", "Staff and invitations", "Academics", "Admission", "Billing", "Roles"] },
  { name: "Admission officer", note: "Follows each applicant from form to enrolment.", menu: ["Applicants", "Assessments", "Question papers", "Fee collections"] },
  { name: "Teacher", note: "Gets the teaching work without the office clutter.", menu: ["My classes", "Admission assessments"] },
];

// ready: false = "Planned" badge. Feature chalu hole true korun.
export const features = [
  { title: "Students", text: "Profiles, guardians, documents and class history in one record.", ready: true },
  { title: "Staff and invitations", text: "Keep a staff directory and invite people by email with a role.", ready: true },
  { title: "Admission", text: "Track applicants, assessments, question papers and fee collections.", ready: true },
  { title: "Roles and permissions", text: "Create roles that match how your school actually works.", ready: true },
  { title: "SMS and email", text: "Send notices to guardians from your school workspace.", ready: true },
  { title: "Attendance", text: "Daily attendance and reports.", ready: false },
  { title: "Fees and accounts", text: "Fee structures, invoices, payments and expenses.", ready: false },
  { title: "Parent and student portal", text: "A separate sign-in for families.", ready: false },
];

export const steps = [
  { title: "Create your account", text: "Sign up with your email address." },
  { title: "Set up your school", text: "Add the school name and basic details to open its workspace." },
  { title: "Invite your team", text: "Give each person a role, then add your students." },
];

// Asol school er onumoti niye quote boshan. Array khali rakhle section ta lukiye jabe.
export const testimonials: { quote: string; name: string; role: string }[] = [
  { quote: "[A real quote from your first school goes here]", name: "[Name]", role: "[Principal, school name]" },
  { quote: "[What changed in their office work]", name: "[Name]", role: "[Administrator, school name]" },
  { quote: "[What a teacher finds useful]", name: "[Name]", role: "[Teacher, school name]" },
];

export const faqs = [
  { q: "Who is EduNex for?", a: "Schools that want students, staff and admissions managed in one place." },
  { q: "Do I need to install anything?", a: "No. EduNex runs in a web browser on a computer or phone." },
  { q: "Can one person get only some of the menus?", a: "Yes. You choose a role for each person, and the role decides which menus they get." },
  { q: "Is each school's data separate?", a: "Each school has its own workspace, and records are tied to that school." },
  { q: "Is there a parent portal?", a: "Not yet. It is planned." },
  { q: "How do I start?", a: "Create an account, set up your school, then invite your team." },
];
