const config = {
  home: {
    title:
      "Aquakart | India's Leading Water Softening & Purification Solutions",
    keywords:
      "Aquakart, Water Softeners, RO Purifiers, Best Water Filters, water softeners near me, Hard Water Treatment, Home Water Solutions, Water Purification Systems, Whole House Filtration, Soft Water Treatment, Water Softeners in Hyderabad, RO Purifiers in Hyderabad, Water Filters Gachibowli, Water Filters Jubilee Hills, Hard Water Solution Madhapur, Softener Dealers Kondapur, Whole House RO Hyderabad",
    keyphrases:
      "Aquakart, Water Softeners, RO Purifiers, Home Water Solutions, Hard Water Treatment, Best Water Purifiers, Hyderabad Water Softener Services, RO Purifier Setup Gachibowli, Hard Water Fix Jubilee Hills, Water Filtration Experts Madhapur, Aquakart in Hyderabad",
    url: "https://aquakart.co.in",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Aquakart offers India's best water treatment solutions, including advanced water softeners, RO purifiers, and whole-house filtration systems. Enjoy clean, soft water at home with our high-quality products.",
    follow: true,
  },
  shop: {
    title:
      "Aquakart | Buy Automatic & Manual Water Softeners, RO Purifiers &  Sand and Iron Filters",
    keywords:
      "Buy Water Softeners, RO Purifiers, Hard Water Filters, UV Water Purifiers, Water Filtration Systems, Home Water Solutions, Aquakart Online Store, Whole House Water Filters, RO Purifiers Hyderabad, Water Softeners Hyderabad, Water Filters Gachibowli, RO Systems Jubilee Hills, Water Treatment Kukatpally",
    keyphrases:
      "Aquakart Water Softeners, Buy RO Purifiers Online, Hard Water Treatment, Best Water Filters, Shop Water Purification Systems, RO Purifiers in Hyderabad, Water Softener Dealers Jubilee Hills, Online Water Filters Gachibowli",
    url: "https://aquakart.co.in/shop",
    photos: "https://aquakart.co.in/images/shop.jpg",
    description:
      "Shop high-quality water softeners, RO purifiers, and filtration systems at Aquakart. Find the best solutions for hard water treatment and pure drinking water for your home and office.",
    follow: true,
  },
  // Review-only prototype of the redesigned shop: never indexed; canonical
  // points at /shop so nothing competes with it.
  "shop-preview": {
    title: "Aquakart showroom preview",
    keywords: "",
    keyphrases: "",
    url: "https://aquakart.co.in/shop",
    photos: "https://aquakart.co.in/images/shop.jpg",
    description:
      "Preview of the redesigned Aquakart shop. The live catalogue is at /shop.",
    follow: false,
    robots: "noindex, nofollow",
  },
  softeners_hyderabad: {
    title:
      "Best Water Softeners in Hyderabad | Hard Water Solutions | Aquakart",
    keywords:
      "Water Softeners Hyderabad, hard water solutions Hyderabad, whole house water softener, salt-free water softener, automatic water softener, water softener installation Hyderabad, RO purifiers Hyderabad, best water filter for hair and skin, water conditioner Hyderabad, Gachibowli water softener, Jubilee Hills water treatment, Madhapur soft water, Kondapur water filters, Kukatpally water softener services",
    keyphrases:
      "Best Water Softener Dealers in Hyderabad, Hard Water Treatment for Home, Automatic Water Softener Price in Hyderabad, Whole House Water Filtration System Hyderabad, Water Softener Installation near me, Aquakart Hyderabad Reviews, Soft water for hair fall Hyderabad",
    url: "https://aquakart.co.in/softeners_hyderabad",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Looking for the best water softener in Hyderabad? Aquakart offers premium automatic and manual water softeners to treat hard water, protect your appliances, and improve skin & hair health. Get a free consultation today!",
    follow: true,
  },
  compare: {
    title: "Compare Water Softeners & RO Purifiers | Aquakart",
    keywords:
      "compare water softeners, compare RO purifiers, water softener comparison, RO purifier comparison, water treatment product comparison, water softener price comparison, whole house water softener comparison, water purifier comparison, water filtration system comparison, Aquakart compare",
    keyphrases:
      "compare water softeners side by side, compare RO purifiers online, water softener price and capacity comparison, compare water treatment systems, whole house water softener comparison, choose the right water softener, compare water purifier specifications",
    url: "https://aquakart.co.in/compare",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png",
    description:
      "Compare Aquakart water softeners, RO purifiers and water-treatment products side by side by price, capacity, coverage, warranty and specifications.",
    robots:
      "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1",
    ogTitle: "Compare Water Treatment Products Side by Side | Aquakart",
    ogDescription:
      "Compare water softeners, RO purifiers and filtration products by price, capacity, warranty, coverage and technical specifications.",
    twitterTitle: "Compare Water Softeners & RO Purifiers | Aquakart",
    twitterDescription:
      "Build a shortlist and compare Aquakart water-treatment products side by side before you decide.",
    schemaJson: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": "https://aquakart.co.in/compare#webpage",
      url: "https://aquakart.co.in/compare",
      name: "Compare Water Softeners & RO Purifiers | Aquakart",
      description:
        "Compare Aquakart water softeners, RO purifiers and water-treatment products side by side by price, capacity, coverage, warranty and specifications.",
      isPartOf: { "@id": "https://aquakart.co.in#website" },
      breadcrumb: { "@id": "https://aquakart.co.in/compare#breadcrumb" },
    },
    follow: true,
  },
  blogs: {
    title: "Water Softener, RO & Hard Water Guides | Aquakart",
    keywords:
      "water softener guide, RO purifier guide, hard water solutions, water filtration guide, water softener maintenance, home water treatment, whole house water filter, pressure booster guide, water quality India, Aquakart guides",
    keyphrases:
      "water softener buying guide, RO purifier buying guide, hard water treatment guide, home water filtration advice, water treatment guides India",
    url: "https://aquakart.co.in/blogs",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Expert guides on water softeners, RO purifiers, hard water, filtration, pumps and home water treatment. Learn, compare and choose the right solution.",
    robots:
      "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1",
    ogTitle: "Water Treatment Guides & Expert Advice | Aquakart",
    ogDescription:
      "Practical guides for water softeners, RO purifiers, hard water treatment, filters, pumps and better home water decisions.",
    twitterTitle: "Water Softener, RO & Hard Water Guides | Aquakart",
    twitterDescription:
      "Practical Aquakart guides for hard water, water softeners, RO purifiers, filtration, pumps and home water treatment.",
    schemaJson: {
      "@context": "https://schema.org",
      "@type": "Blog",
      "@id": "https://aquakart.co.in/blogs#blog",
      url: "https://aquakart.co.in/blogs",
      name: "Aquakart Water Treatment Guides",
      description:
        "Practical guides and expert information about water softeners, RO purification, hard water, filtration, pumps and home water treatment.",
      publisher: { "@id": "https://aquakart.co.in#organization" },
    },
    follow: true,
  },
  contact: {
    title: "Contact Aquakart | Customer Support & Inquiries",
    keywords:
      "Contact Aquakart, Customer Support, Water Softener Queries, RO Purifier Assistance, Hyderabad Water Filter Help",
    keyphrases:
      "Aquakart Customer Support, Water Softener Help, Contact Us Hyderabad",
    url: "https://aquakart.co.in/contact",
    photos: "https://aquakart.co.in/images/contact.jpg",
    description:
      "Need assistance? Contact Aquakart for customer support, product inquiries, and expert advice on water purification solutions.",
    follow: true,
  },
  about: {
    title: "About Aquakart | Water Softeners & Water Treatment Experts",
    keywords:
      "Aquakart, about Aquakart, water softener company, water treatment company India, water softener Hyderabad, hard water solutions, RO purifier solutions, home water treatment, whole house water filtration, water quality solutions India",
    keyphrases:
      "about Aquakart water solutions, water softener company in Hyderabad, home water treatment experts, hard water treatment solutions India, water purification solutions for homes, Aquakart water softeners",
    url: "https://aquakart.co.in/about",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png",
    description:
      "Learn about Aquakart's journey since 2021, our approach to water softeners, RO purification and home water treatment, and the customers we serve.",
    robots:
      "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1",
    ogTitle: "About Aquakart | Better Water for Indian Homes",
    ogDescription:
      "Discover Aquakart's story, our water-treatment expertise, customer-first approach and commitment to practical solutions for better home water.",
    twitterTitle: "About Aquakart | Water Treatment Experts",
    twitterDescription:
      "Meet Aquakart and learn how we help homes choose practical solutions for hard water, purification and better water quality.",
    schemaJson: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      "@id": "https://aquakart.co.in/about#webpage",
      url: "https://aquakart.co.in/about",
      name: "About Aquakart",
      description:
        "Learn about Aquakart's journey, water-treatment expertise and approach to helping homes improve water quality.",
      isPartOf: { "@id": "https://aquakart.co.in#website" },
      mainEntity: { "@id": "https://aquakart.co.in#organization" },
      breadcrumb: { "@id": "https://aquakart.co.in/about#breadcrumb" },
    },
    follow: true,
  },
  faq: {
    title: "FAQs | Aquakart Water Softener & Purifier Queries",
    keywords:
      "Aquakart FAQs, Water Softener Questions, RO Purifier Guide, Water Filter Support, Hyderabad RO Support, Local Water Issues",
    keyphrases:
      "Common Water Softener Questions, RO Purifier FAQs, Water Filtration Help, Hyderabad Water Troubleshooting",
    url: "https://aquakart.co.in/faq",
    photos: "https://aquakart.co.in/images/faq.jpg",
    description:
      "Find answers to frequently asked questions about Aquakart water softeners, RO purifiers, and home water filtration systems.",
    follow: true,
  },
  installation: {
    title: "Installation Services | Aquakart Water Softeners & RO Purifiers",
    keywords:
      "Aquakart Installation, Water Softener Setup, RO Purifier Installation Service, Hyderabad Softener Technicians, Gachibowli RO Installer",
    keyphrases:
      "Water Softener Installation, RO Purifier Setup, Home Water Filtration Install, Hyderabad RO Services, Aquakart Installation Support",
    url: "https://aquakart.co.in/installation",
    photos: "https://aquakart.co.in/images/installation.jpg",
    description:
      "Get professional installation services for Aquakart water softeners and RO purifiers. Ensure proper setup for clean and safe water at home.",
    follow: true,
  },
  offers: {
    title: "Special Offers & Discounts | Aquakart Water Softener Solutions",
    keywords:
      "Aquakart Deals, Water Softener Offers, RO Purifier Discounts, Best Prices, Hyderabad RO Offers, Water Filter Coupons Jubilee Hills",
    keyphrases:
      "Water Softener Discounts, RO Purifier Coupons, Aquakart Special Offers, Local Water Filter Deals Hyderabad",
    url: "https://aquakart.co.in/offers",
    photos: "https://aquakart.co.in/images/offers.jpg",
    description:
      "Explore special offers and discounts on Aquakart water softeners, RO purifiers, and filtration products. Limited-time deals available now!",
    follow: true,
  },
  privacyPolicy: {
    title: "Privacy Policy | Aquakart Water Softener Solutions",
    keywords:
      "Aquakart Privacy Policy, Data Security, Customer Information Protection, Water Solutions Privacy",
    keyphrases: "Privacy Policy, Customer Data Protection, Aquakart Privacy",
    url: "https://aquakart.co.in/privacy-policy",
    photos: "https://aquakart.co.in/images/privacy-policy.jpg",
    description:
      "Read Aquakart's privacy policy to learn how we protect your data, ensure security, and maintain confidentiality for a safe online shopping experience.",
    follow: false,
  },
  termsConditions: {
    title: "Terms & Conditions | Aquakart Water Softener Solutions",
    keywords:
      "Aquakart Terms & Conditions, Online Purchase Terms, Customer Agreement, Water Product Policies",
    keyphrases: "Terms of Service, Customer Agreement, Aquakart Policies",
    url: "https://aquakart.co.in/terms-conditions",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Review the terms and conditions for using Aquakart, purchasing water softeners, RO purifiers, and other products online. Understand our policies before shopping.",
    follow: false,
  },
  "softener-planner": {
    title: "Softener Planning | Aquakart Water Softener Solutions",
    keywords:
      "Aquakart Softener Planning, Water Softener Calculator, RO Purifier Calculator, Best Water Filters, Hyderabad RO Offers, Water Filter Coupons Jubilee Hills",
    keyphrases:
      "Water Softener Discounts, RO Purifier Coupons, Aquakart Special Offers, Local Water Filter Deals Hyderabad",
    url: "https://aquakart.co.in/softener-planner",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Explore special offers and discounts on Aquakart water softeners, RO purifiers, and filtration products. Limited-time deals available now!",
    follow: true,
  },
  "softeners-hyderabad": {
    title:
      "Softeners Installed in Hyderabad | Aquakart Water softener Solutions",
    keywords:
      "Softeners in Hyderabad, RO purifiers in Hyderabad, Aquakart Softener Planning, Water Softener Calculator, RO Purifier Calculator, Best Water Filters, Hyderabad RO Offers, Water Filter Coupons Jubilee Hills",
    keyphrases:
      "Water Softener Discounts, RO Purifier Coupons, Aquakart Special Offers, Local Water Filter Deals Hyderabad",
    url: "https://aquakart.co.in/softeners-hyderabad",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Unlike typical installers, Aquakart is a leading water softener company in Hyderabad that combines expert installation with complete technical knowledge and long-term system support.",
    follow: true,
  },
  // Path-matched keys (router pathname splits produce these)
  categories: {
    title: "Shop by Categories | Water Softeners, Purifiers & More | Aquakart",
    keywords:
      "Aquakart categories, water purifiers, water softeners, water dispensers, storage tanks, plumbing accessories, water filtration systems, Hyderabad water solutions",
    keyphrases:
      "Water purifier categories, Aquakart product collections, water solutions India, home water management",
    url: "https://aquakart.co.in/categories",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1717355833/Blogs/TitleImages/z5sqkhkvawe0xcaliiei.jpg",
    description:
      "Browse all Aquakart product categories. Find water softeners, RO purifiers, dispensers, storage tanks, and plumbing accessories for your home or business.",
    follow: true,
  },
  "contact-us": {
    title: "Contact Aquakart | Water Softener Support & Enquiries",
    keywords:
      "contact Aquakart, Aquakart customer support, water softener support, water softener enquiry, water treatment consultation, RO purifier support, hard water solution support, water softener Hyderabad, water treatment Telangana, water treatment Andhra Pradesh",
    keyphrases:
      "contact Aquakart customer support, water softener support Hyderabad, water treatment consultation, hard water solution enquiry, RO purifier customer support, Aquakart WhatsApp support, water softener product enquiry",
    url: "https://aquakart.co.in/contact-us",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png",
    description:
      "Contact Aquakart for water softener, RO purifier and water-treatment support. Call, WhatsApp, email or send an enquiry to our water solutions team.",
    robots:
      "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1",
    ogTitle: "Contact Aquakart | Water Treatment Support",
    ogDescription:
      "Need help with hard water, water softeners, RO purification or product selection? Contact the Aquakart team by phone, WhatsApp, email or enquiry form.",
    twitterTitle: "Contact Aquakart | Water Solutions Support",
    twitterDescription:
      "Talk to Aquakart about water softeners, RO purifiers, hard water problems, installations and product enquiries.",
    schemaJson: {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      "@id": "https://aquakart.co.in/contact-us#webpage",
      url: "https://aquakart.co.in/contact-us",
      name: "Contact Aquakart",
      description:
        "Contact Aquakart for water softener, RO purifier and water-treatment support and product enquiries.",
      isPartOf: { "@id": "https://aquakart.co.in#website" },
      about: { "@id": "https://aquakart.co.in#organization" },
      breadcrumb: { "@id": "https://aquakart.co.in/contact-us#breadcrumb" },
    },
    follow: true,
  },
  "privacy-policy": {
    title: "Privacy Policy | Aquakart",
    keywords:
      "Aquakart privacy policy, Aquakart data privacy, customer data protection, personal information policy, ecommerce privacy policy, Aquakart customer privacy",
    keyphrases:
      "Aquakart privacy policy, how Aquakart uses customer data, Aquakart personal information policy, Aquakart data protection",
    url: "https://aquakart.co.in/privacy-policy",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png",
    description:
      "Read Aquakart's Privacy Policy to understand how personal information is collected, used, shared and safeguarded when you use our website and services.",
    robots:
      "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1",
    ogTitle: "Aquakart Privacy Policy",
    ogDescription:
      "Learn how Aquakart handles personal information, customer data, service communications and privacy choices.",
    twitterTitle: "Aquakart Privacy Policy",
    twitterDescription:
      "Learn how Aquakart collects, uses and safeguards personal information when you use our website and services.",
    schemaJson: {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": "https://aquakart.co.in/privacy-policy#webpage",
      url: "https://aquakart.co.in/privacy-policy",
      name: "Privacy Policy | Aquakart",
      description:
        "Read Aquakart's Privacy Policy to understand how personal information is collected, used, shared and safeguarded when you use our website and services.",
      isPartOf: { "@id": "https://aquakart.co.in#website" },
      publisher: { "@id": "https://aquakart.co.in#organization" },
      breadcrumb: { "@id": "https://aquakart.co.in/privacy-policy#breadcrumb" },
    },
    follow: true,
  },
  "terms-and-conditions": {
    title: "Terms & Conditions | Aquakart Water Solutions",
    keywords:
      "Aquakart Terms & Conditions, Online Purchase Terms, Customer Agreement",
    keyphrases: "Terms of Service, Customer Agreement, Aquakart Policies",
    url: "https://aquakart.co.in/terms-and-conditions",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png",
    description:
      "Review the terms and conditions for using Aquakart and purchasing water softeners, RO purifiers, and other products online.",
    follow: false,
  },
  "shipping-policy": {
    title: "Shipping Policy | Aquakart Water Solutions",
    keywords:
      "Aquakart Shipping, Delivery Policy, Water Softener Delivery, Free Shipping India",
    keyphrases:
      "Aquakart delivery times, shipping charges, free delivery water softeners",
    url: "https://aquakart.co.in/shipping-policy",
    photos:
      "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png",
    description:
      "Learn about Aquakart's shipping policy, delivery timelines, and shipping charges for water softeners, purifiers, and accessories across India.",
    follow: false,
  },
};

export default config;
