// Catering price list and copy: the single source of truth for the /catering page and its spec
import { formatAmount } from '../../shared/format/price';

export interface CateringPrice {
  // Which option the price buys, e.g. 'Veggie' or 'Per pint'; absent for a single price
  readonly label?: string;
  // US cents
  readonly minor: number;
}

export interface CateringItem {
  // Kebab-case, unique across the page
  readonly id: string;
  readonly name: string;
  // What is in it
  readonly description?: string;
  // Short qualifier, e.g. a piece count or spice level
  readonly note?: string;
  // Pick-one options
  readonly choices?: readonly string[];
  // At least one
  readonly prices: readonly CateringPrice[];
}

// Foil pan illustrations: one per price section, plus a lidded pan stack for the hero
export const PAN_KINDS = [
  'appetizers',
  'rice',
  'soups',
  'meat',
  'bibimbap',
  'noodles',
  'banchan',
  'kimchi',
  'stack',
] as const;

export type PanKind = (typeof PAN_KINDS)[number];

export interface CateringSection {
  // Fragment id the section nav links to
  readonly id: string;
  readonly title: string;
  // Korean label
  readonly kr: string;
  // What a price buys in this section
  readonly unit: string;
  // Pan illustration beside the heading
  readonly art: PanKind;
  readonly items: readonly CateringItem[];
}

export interface DeliveryFee {
  readonly id: string;
  readonly range: string;
  // Distance band in miles, drawn to scale by the delivery diagram
  readonly fromMiles: number;
  readonly toMiles: number;
  // US cents
  readonly minor: number;
}

export interface CateringStep {
  readonly id: 'choose' | 'notice' | 'hot';
  readonly title: string;
  readonly body: string;
}

export const CATERING_SECTIONS: readonly CateringSection[] = [
  {
    id: 'appetizers',
    title: 'Appetizers',
    kr: '애피타이저',
    unit: 'Per 4.25 quart pan, serves about 8 to 9',
    art: 'appetizers',
    items: [
      { id: 'kimchi-pancake', name: 'Kimchi pancake', prices: [{ minor: 7000 }] },
      { id: 'seafood-pancake', name: 'Seafood pancake', prices: [{ minor: 8000 }] },
      {
        id: 'mandu',
        name: 'Mandu',
        description: 'Fried dumplings',
        prices: [
          { label: 'Veggie', minor: 6000 },
          { label: 'Beef', minor: 8000 },
          { label: 'Kimchi', minor: 7000 },
        ],
      },
      {
        id: 'ddukbokki',
        name: 'Ddukbokki',
        description: 'Rice cake, fish cake and veggies sauteed in a sweet and tangy sauce',
        prices: [{ minor: 8000 }],
      },
      {
        id: 'cheese-pancake',
        name: 'Cheese pancake',
        description: 'Mozzarella and cheddar',
        prices: [{ minor: 8000 }],
      },
      {
        id: 'chicken-wings',
        name: 'Sweet and spicy jumbo chicken wings',
        note: 'About 30 pcs',
        prices: [{ minor: 6000 }],
      },
      {
        id: 'kimmari',
        name: 'Kimmari',
        description: 'Deep-fried sweet potato noodles rolled in seaweed',
        prices: [{ minor: 7000 }],
      },
      {
        id: 'kimbop',
        name: 'Kimbop',
        description: 'Sushi-like rolls of beef, veggies, fried egg and seaweed',
        note: '11 rolls',
        prices: [{ minor: 10000 }],
      },
    ],
  },
  {
    id: 'rice',
    title: 'Rice dishes',
    kr: '밥',
    unit: 'Per 4.25 quart pan',
    art: 'rice',
    items: [
      { id: 'steamed-rice', name: 'Steamed rice', prices: [{ minor: 2000 }] },
      {
        id: 'veggie-fried-rice',
        name: 'Veggie fried rice',
        description: 'Carrots, peas and corn, topped with 9 sunny-side-up eggs',
        prices: [{ minor: 4000 }],
      },
      {
        id: 'kimchi-fried-rice',
        name: 'Kimchi fried rice',
        description: 'Topped with 9 sunny-side-up eggs',
        prices: [{ minor: 5000 }],
      },
    ],
  },
  {
    id: 'soups',
    title: 'Soups and stews',
    kr: '찌개',
    unit: 'Per gallon',
    art: 'soups',
    items: [
      {
        id: 'boodae-jungol',
        name: 'Boodae jungol',
        description: 'Bacon, spam and sausages with kimchi, tofu and onions',
        note: 'Hot and spicy',
        prices: [{ minor: 6000 }],
      },
      {
        id: 'yookgaejang',
        name: 'Yookgaejang',
        description: 'Beef, veggies and onions',
        note: 'Spicy',
        prices: [{ minor: 6000 }],
      },
      { id: 'kimchi-chigae', name: 'Kimchi chigae', prices: [{ minor: 5000 }] },
      {
        id: 'doenjang-chigae',
        name: 'Doenjang chigae',
        description: 'Soybean paste stew with tofu and veggies',
        prices: [{ minor: 5000 }],
      },
    ],
  },
  {
    id: 'meat',
    title: 'Meat',
    kr: '고기',
    unit: 'Per 4.25 quart pan',
    art: 'meat',
    items: [
      { id: 'chicken-bulgogi', name: 'Chicken bulgogi', prices: [{ minor: 10000 }] },
      { id: 'pork-bulgogi', name: 'Pork bulgogi (doeji bulgogi)', prices: [{ minor: 10000 }] },
      {
        id: 'pork-belly-kimchi',
        name: 'Stir-fried pork belly with kimchi',
        prices: [{ minor: 10000 }],
      },
      {
        id: 'galbi',
        name: 'Galbi',
        description: 'Short ribs marinated in our house sauce',
        prices: [{ minor: 19000 }],
      },
      {
        id: 'squid',
        name: 'Stir-fried squid',
        description: 'With veggies in a sweet and spicy sauce',
        prices: [{ minor: 11000 }],
      },
      {
        id: 'beef-bulgogi',
        name: 'Beef bulgogi',
        description: 'Tender sliced beef in our house sauce',
        prices: [{ minor: 13000 }],
      },
      { id: 'bossam', name: 'Bossam', prices: [{ minor: 12000 }] },
      { id: 'fried-pork', name: 'Breaded fried pork', prices: [{ minor: 11000 }] },
      {
        id: 'pork-belly-veggies',
        name: 'Stir-fried pork belly with veggies',
        note: 'Not spicy',
        prices: [{ minor: 10000 }],
      },
    ],
  },
  {
    id: 'bibimbap',
    title: 'Bibimbap',
    kr: '비빔밥',
    unit: 'Full 8.5 quart tray serves about 18',
    art: 'bibimbap',
    items: [
      {
        id: 'bibimbap',
        name: 'Bibimbap',
        description:
          'Rice, fried egg, assorted veggies and sesame oil, with house sweet chili paste on the side',
        choices: ['Beef', 'Chicken', 'Tofu', 'Vegetarian'],
        prices: [
          { label: 'Full tray, about 18 people', minor: 11000 },
          { label: 'Half tray', minor: 7000 },
        ],
      },
    ],
  },
  {
    id: 'noodles',
    title: 'Noodles',
    kr: '면',
    unit: 'Per 4.25 quart pan',
    art: 'noodles',
    items: [
      {
        id: 'japchae',
        name: 'Japchae',
        description: 'Potato noodles stir-fried with veggies',
        note: 'No meat',
        prices: [{ minor: 8000 }],
      },
    ],
  },
  {
    id: 'banchan',
    title: 'Banchan',
    kr: '반찬',
    unit: 'Korean side dishes',
    art: 'banchan',
    items: [
      {
        id: 'banchan',
        name: 'Banchan',
        choices: [
          'Bean sprouts',
          'Fish cake',
          'Potato',
          'Cucumber kimchi',
          'Tofu with homemade soy sauce',
          'Shredded radish and carrots',
          'Seaweed',
        ],
        prices: [
          { label: 'Per pan, each', minor: 3000 },
          { label: 'Per pint', minor: 700 },
        ],
      },
    ],
  },
  {
    id: 'kimchi',
    title: 'Kimchi',
    kr: '김치',
    unit: 'Fermented spicy cabbage',
    art: 'kimchi',
    items: [
      {
        id: 'kimchi',
        name: 'Kimchi',
        prices: [
          { label: 'Per pan', minor: 3000 },
          { label: 'Per pint', minor: 600 },
          { label: 'Per quart', minor: 1000 },
        ],
      },
    ],
  },
];

// Each fee is charged on top of a percentage of the order value
export const DELIVERY_FEES: readonly DeliveryFee[] = [
  { id: 'd0-5', range: '0 to 5 miles', fromMiles: 0, toMiles: 5, minor: 2000 },
  { id: 'd5-10', range: '5 to 10 miles', fromMiles: 5, toMiles: 10, minor: 3000 },
  { id: 'd10-20', range: '10 to 20 miles', fromMiles: 10, toMiles: 20, minor: 5000 },
  { id: 'd20-30', range: '20 to 30 miles', fromMiles: 20, toMiles: 30, minor: 8000 },
];

export const DELIVERY_PERCENT = 5;

// Lead times; orders at or above the large amount need the longer one
export const NOTICE = {
  standardHours: 48,
  largeOrderHours: 72,
  largeOrderMinor: 80000,
} as const;

export const CATERING_INTRO =
  'Our 4.25 quart pans serve about 8 to 9 people; bibimbap comes in a full-size 8.5 quart tray. Everything is freshly cooked and healthy, and travels in thermal insulated catering cases that keep it hot for a long time.';

export const FREE_OF_CHARGE = 'Serving and tableware: plates, napkins and the rest.';

export const NOTICE_COPY = `Order at least ${NOTICE.standardHours} hours ahead, or ${NOTICE.largeOrderHours} hours for orders of ${formatAmount(NOTICE.largeOrderMinor, 'USD')} or more.`;

// Shown by the steps and the info card
export const KEPT_HOT =
  'Food travels in thermal insulated catering cases that keep it hot for a long time.';

// How catering works, in order
export const CATERING_STEPS: readonly CateringStep[] = [
  {
    id: 'choose',
    title: 'Pick your pans',
    body: 'Choose dishes by the pan, gallon or tray from the lists below.',
  },
  {
    id: 'notice',
    title: 'Give us notice',
    body: `At least ${NOTICE.standardHours} hours ahead, or ${NOTICE.largeOrderHours} hours for orders of ${formatAmount(NOTICE.largeOrderMinor, 'USD')} or more.`,
  },
  {
    id: 'hot',
    title: 'Pickup or delivery, kept hot',
    body: KEPT_HOT,
  },
];

const EMAIL = 'ahjoomahchicago@gmail.com';

// What to tell us: listed beside the contact links and pre-filled into the inquiry email
export const MAIL_PROMPTS = [
  'Event date and time',
  'Number of guests',
  'Pickup or delivery (address)',
  'Dishes and number of pans',
] as const;

const MAIL_BODY = MAIL_PROMPTS.map((prompt) => `${prompt}:`).join('\r\n');

export const CATERING_CONTACT = {
  phoneLabel: '(312) 326-2800',
  phoneHref: 'tel:+13123262800',
  email: EMAIL,
  mailtoHref: `mailto:${EMAIL}?subject=${encodeURIComponent('Catering inquiry')}&body=${encodeURIComponent(MAIL_BODY)}`,
} as const;
