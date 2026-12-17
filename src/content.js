// Static site copy. Projects live in public/data/projects.json (edited from /admin).
export const profile = {
  name: 'Amrithesh',
  surname: 'S Menon',
  role: 'AI Engineer & Full-Stack Developer',
  location: 'Chennai, India',
  email: 'amrithesh23@gmail.com',
  phone: '+91 99611 20659',
  phoneHref: 'tel:+919961120659',
  socials: [
    { label: 'GitHub', href: 'https://github.com/im-Amrith' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/amrithesh-s-menon-1a2b86277/' },
    { label: 'Instagram', href: 'https://www.instagram.com/amrith_23/' },
  ],
};

export const about = {
  lead: 'I build intelligent systems that feel effortless.',
  rest: 'From RAG pipelines and autonomous agents to real-time computer vision, and the interfaces that make them usable.',
  stats: [
    { value: '30+', label: 'Shipped projects' },
    { value: '4', label: 'Internships' },
    { value: '9.10', label: 'CGPA · VIT Chennai' },
  ],
};

export const services = [
  {
    num: '01',
    title: 'AI & Machine Learning',
    body: 'Designing intelligent systems with TensorFlow, PyTorch and LLMs — RAG, agents, vision — to solve messy, real-world data problems.',
  },
  {
    num: '02',
    title: 'Full-Stack Engineering',
    body: 'Scalable, high-performance web apps with React, Next.js, Node and FastAPI, wrapped in interfaces people enjoy using.',
  },
  {
    num: '03',
    title: 'Cloud & DevOps',
    body: 'Shipping on AWS, Docker and Vercel with CI/CD pipelines so ideas go from notebook to production without drama.',
  },
  {
    num: '04',
    title: 'Cyber Security',
    body: 'OWASP-minded engineering, penetration testing and secure-by-default code to keep digital assets protected.',
  },
];

export const experience = [
  {
    role: 'Software Engineering Intern',
    company: 'Cochin Port Authority',
    period: 'May 2026 – Jun 2026',
    points: [
      'Engineered a secure enterprise DocGen pipeline with FastAPI, automating assembly of 80+ page legal tenders.',
      'Implemented a localized RAG architecture for private Markdown extraction with strict data confidentiality.',
    ],
  },
  {
    role: 'Full-Stack & AI Developer',
    company: 'Pivot',
    period: 'May 2026',
    points: [
      'Engineered autonomous AI agents and premium UI/UX to streamline complex enterprise workflows.',
      'Automated extraction of 80+ fields across 2,300 historical files for the Encon project within a month.',
    ],
  },
  {
    role: 'AI + ML Developer',
    company: 'CrispRoot · IIT Ropar',
    period: 'May 2025 – Jul 2025',
    points: [
      'Built an AI chatbot with >90% intent recognition using Rasa, TensorFlow and Flask.',
      'Improved livestock & plant disease prediction accuracy by 15%, reaching 90% model accuracy.',
    ],
  },
  {
    role: 'Summer Research Intern',
    company: 'Vellore Institute of Technology',
    period: 'May 2025 – Jul 2025',
    points: [
      'Pioneered a hybrid AI system for real-time edge traffic control, cutting vehicle wait time by >50%.',
      'Reduced model memory footprint by ~45% for resource-constrained devices.',
    ],
  },
];

export const education = [
  { degree: 'B.Tech CSE (AI & ML)', school: 'VIT Chennai', period: 'Expected 2027', score: 'CGPA 9.10' },
  { degree: 'CBSE 12th — Computer Science', school: 'Bhavan’s Vidya Mandir, Girinagar', period: '2023', score: '95%' },
  { degree: 'CBSE 10th', school: 'Bhavan’s Vidya Mandir, Girinagar', period: '2021', score: '98.41%' },
];

export const skills = [
  ['Python', 'Java', 'C++', 'TypeScript', 'JavaScript', 'SQL', 'C#', 'Swift', 'Kotlin'],
  ['TensorFlow', 'PyTorch', 'OpenCV', 'YOLO', 'LangChain', 'LangGraph', 'RAG', 'LLMs', 'Vector DBs', 'Scikit-learn'],
  ['AWS', 'Docker', 'Kubernetes', 'React', 'Next.js', 'FastAPI', 'Firebase', 'OWASP', 'Burp Suite', 'CI/CD'],
];

export const collage = Array.from({ length: 12 }, (_, i) => `/foot${i + 1}.jpg`);
