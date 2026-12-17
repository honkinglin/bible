/**
 * 「关于本站」页面的文字内容。想改措辞直接改这里，页面会自动更新。
 * 每段都是 { zh, en }；bullets 是列表项。
 * 特殊区块（kind）由页面组件渲染动态内容：progress = 解经进度，translations = 译本与授权，feedback = 反馈按钮。
 */
import type { LocalizedText } from '../types/commentary';

/** 读者反馈/纠错的地址（GitHub Issues）。预填内容的链接由 src/lib/feedback.ts 生成；换成邮箱等其他渠道时两处一起改。 */
export const FEEDBACK_URL = 'https://github.com/honkinglin/bible/issues';
export const SOURCE_URL = 'https://github.com/honkinglin/bible';

export interface AboutSection {
  id: string;
  title: LocalizedText;
  paragraphs?: LocalizedText[];
  bullets?: LocalizedText[];
  kind?: 'progress' | 'translations' | 'feedback';
}

export const ABOUT_INTRO: LocalizedText = {
  zh: '圣经微光是一个免费的中英双语读经网站，希望帮助每一个想读懂圣经的人——无论你是刚信主、读经多年，还是只是好奇。',
  en: 'Bible Insights is a free bilingual (Chinese–English) Bible reading site. It is for anyone who wants to understand the Bible: new believers, long-time readers, and the simply curious.',
};

export const ABOUT_SECTIONS: AboutSection[] = [
  {
    id: 'why',
    title: { zh: '我们为什么做这个网站', en: 'Why we made this' },
    paragraphs: [
      {
        zh: '很多人愿意读圣经，却常常读不懂：古代的历史背景、陌生的习俗、看似矛盾的经文，都会让人卡住。这个网站是一位基督徒发起的个人事工，希望把可靠的经文、清楚的背景说明和贴近生活的思考放在一起，让读经变得更容易一点。',
        en: 'Many people want to read the Bible but get stuck: unfamiliar history, ancient customs, and passages that seem to contradict each other. This site began as one Christian’s personal ministry, bringing together reliable Scripture text, clear background notes, and down-to-earth reflection so that reading the Bible becomes a little easier.',
      },
    ],
  },
  {
    id: 'what',
    title: { zh: '这里有什么', en: 'What you’ll find here' },
    bullets: [
      { zh: '中英对照的全本圣经，可以切换中文译本和英文译本。', en: 'The whole Bible side by side in Chinese and English, with a choice of translations.' },
      { zh: '逐章解经：一分钟导读、读者常问的问题、重点经文和字词注释、生活应用。', en: 'Chapter-by-chapter notes: a one-minute overview, common questions, key verses, word notes, and everyday application.' },
      { zh: '每一章、每一节都有自己的链接，方便收藏和分享。', en: 'A link for every chapter and verse, easy to bookmark and share.' },
      { zh: '书签：给喜欢的经文加书签，随时在「我的书签」里找到。', en: 'Bookmarks: save the verses you love and find them again on one page.' },
      { zh: '读经计划：一年读完圣经、新约 90 天等，每天读一点，读完一章标记已读。', en: 'Reading plans, such as the Bible in a year or the New Testament in 90 days, with chapters you can mark as read.' },
      { zh: '可以添加到手机桌面，没网也能读：读过的章节会自动保存，也可以在「阅读设置」里下载全本。', en: 'Add it to your home screen and read offline: chapters you open are saved, or download the whole Bible in Reading settings.' },
    ],
  },
  {
    id: 'ai',
    title: { zh: 'AI 在这里做什么', en: 'How we use AI' },
    paragraphs: [
      {
        zh: '本站的解经由 AI 辅助撰写。我们给 AI 制定了明确的写作原则：以经解经，先讲清经文在当时的原意再谈应用，不编造史料和引文，遇到有争议的问题要公平介绍不同观点。',
        en: 'The commentary on this site is written with the help of AI. We give it clear rules: let Scripture interpret Scripture, explain what a passage meant to its first readers before applying it, never invent sources or quotations, and present differing views fairly on disputed questions.',
      },
      {
        zh: 'AI 能帮我们把大量的背景知识整理得通俗易懂，但它也会出错。所以经文本身永远是第一位的，解经只是帮助你读经的工具，不能代替圣经，也不能代替教会的教导和群体生活。',
        en: 'AI helps us make a great deal of background knowledge accessible, but it can make mistakes. Scripture itself always comes first. These notes are a reading aid; they do not replace the Bible, or the teaching and fellowship of a local church.',
      },
    ],
  },
  {
    id: 'checks',
    title: { zh: '我们怎样把关', en: 'What we make sure of' },
    bullets: [
      {
        zh: '经文准确：网站上的经文完全采用已出版的可靠译本，一字不改。',
        en: 'Accurate Scripture: the Bible text comes word for word from established, published translations.',
      },
      {
        zh: '自动检查：每一章解经在发布前都会被程序检查，例如引用的经节是否真实存在、节号是否在本章范围内。',
        en: 'Automatic checks: before publishing, every chapter is checked by software, for example that every cited verse actually exists.',
      },
      {
        zh: '解经是开放的参考：每个人对经文的理解和领受可能不同。这里的解经是帮助你自己读经、思考的起点，不是标准答案。',
        en: 'Notes are an open resource: people understand and apply Scripture differently. These notes are a starting point for your own reading and reflection, not the final word.',
      },
      {
        zh: '持续修正：发现明显的错误或不妥当的地方，欢迎告诉我们，我们会修改。',
        en: 'Ongoing corrections: if you find a clear mistake or something inappropriate, tell us and we will fix it.',
      },
    ],
    kind: 'progress',
  },
  {
    id: 'beliefs',
    title: { zh: '信仰立场', en: 'What we believe' },
    paragraphs: [
      {
        zh: '本站认同历代教会共同承认的基本信仰，也就是《使徒信经》和《尼西亚信经》所表达的核心真理：',
        en: 'We hold to the historic Christian faith shared by the church through the ages, as expressed in the Apostles’ Creed and the Nicene Creed:',
      },
    ],
    bullets: [
      { zh: '独一的真神，永远以圣父、圣子、圣灵三个位格存在。', en: 'There is one true God, eternally existing as Father, Son, and Holy Spirit.' },
      { zh: '耶稣基督是完全的神，也是完全的人；祂为童贞女所生，过了无罪的一生。', en: 'Jesus Christ is fully God and fully man, born of a virgin, and lived a sinless life.' },
      { zh: '基督为我们的罪死在十字架上，第三天身体复活，升天，将来要再来。', en: 'Christ died on the cross for our sins, rose bodily on the third day, ascended into heaven, and will come again.' },
      { zh: '人得救是本乎恩、因着信，是神白白的恩典，不是靠自己的行为。', en: 'Salvation is by grace through faith, a free gift of God, not earned by our works.' },
      { zh: '圣经是神所默示的话语，是信仰和生活的最高准则。', en: 'The Bible is the inspired Word of God and the final authority for faith and life.' },
    ],
  },
  {
    id: 'disputed',
    title: { zh: '对有争议问题的态度', en: 'On disputed questions' },
    paragraphs: [
      {
        zh: '在创造的方式与时间、预定与自由意志、洗礼与圣餐、末世的次序、属灵恩赐等问题上，忠心的基督徒之间一直有不同看法。遇到这些问题时，我们会公平介绍几种主流观点和各自的经文依据，不替你下结论。我们鼓励你和所在教会的牧者一起讨论。',
        en: 'Faithful Christians have long differed on questions such as how and when God created, predestination and free will, baptism and the Lord’s Supper, the order of the end times, and spiritual gifts. On these topics we fairly present the main views and their biblical reasons without deciding for you, and we encourage you to talk them through with the leaders of your own church.',
      },
    ],
  },
  {
    id: 'translations',
    title: { zh: '经文译本', en: 'Bible translations' },
    paragraphs: [
      {
        zh: '本站只使用公有领域或开放授权的译本，并按授权要求注明出处：',
        en: 'We only use translations that are in the public domain or openly licensed, credited as their licenses require:',
      },
    ],
    kind: 'translations',
  },
  {
    id: 'privacy',
    title: { zh: '隐私', en: 'Privacy' },
    bullets: [
      {
        zh: '不需要注册或登录。阅读设置、读到的位置、书签、读经计划进度和离线保存的经文只保存在你自己的设备上。',
        en: 'No sign-up or login. Your reading settings, last position, bookmarks, reading plan progress and offline copies are stored only on your own device.',
      },
      {
        zh: '搜索在你的浏览器里完成，输入的内容不会发送给任何人。',
        en: 'Search runs in your browser. What you type is not sent anywhere.',
      },
      {
        zh: '我们用 Vercel Web Analytics 统计每一页的访问次数，帮助我们决定先为哪些章节写解经。它不使用 cookie，也不识别你是谁。',
        en: 'We count page views with Vercel Web Analytics to decide which chapters need notes first. It uses no cookies and does not identify you.',
      },
    ],
  },
  {
    id: 'feedback',
    title: { zh: '发现错误？', en: 'Found a mistake?' },
    paragraphs: [
      {
        zh: '如果你发现解经有错误、不准确或不妥当的地方，非常欢迎告诉我们。每一条反馈都会帮助这个网站变得更可靠。本站的代码也是公开的。',
        en: 'If you find something wrong, inaccurate, or inappropriate in the notes, please tell us. Every piece of feedback makes this site more reliable. The site’s source code is public, too.',
      },
    ],
    kind: 'feedback',
  },
];
