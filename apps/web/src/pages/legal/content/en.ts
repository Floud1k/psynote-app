import { WITHDRAWAL_DAYS } from '@psynote/contracts';
import type { LegalTexts } from './types';


const OPERATOR = 'Lets Improove, ul. Dzielna 72 lok. 15, 01-029 Warszawa, Polska, NIP: PL5214111745';
const EMAIL = 'hlebishenko@gmail.com';

export const en: LegalTexts = {
  ui: {
    version: 'Version of',
    back: 'Back',
    otherDoc: {
      privacy: 'Privacy Policy',
      terms: 'Terms of Use',
      refund: 'Cancellation and Refunds',
      pricing: 'Pricing',
    },
    contents: 'Contents',
  },

  privacy: {
    title: 'Privacy Policy',
    lead: 'How PsyNote processes and protects the personal data of psychologists and their clients.',
    sections: [
      {
        id: 'general',
        title: '1. General provisions',
        blocks: [
          `This Policy describes the processing of personal data in the PsyNote web application (the “Service”), an online notebook for a psychologist’s private practice. Operator of the Service: ${OPERATOR} (the “Operator”, “we”).`,
          'The primary legal framework is the EU General Data Protection Regulation (Regulation (EU) 2016/679, GDPR) and the law of the Republic of Poland. For users from the Republic of Belarus and the Russian Federation we also take into account Law of the Republic of Belarus No. 99-Z of 7 May 2021 “On Personal Data Protection” and Russian Federal Law No. 152-FZ of 27 July 2006 “On Personal Data” (section 11).',
          'By registering and using the Service you confirm that you have read this Policy and consent to the processing of your personal data on the terms described.',
        ],
      },
      {
        id: 'roles',
        title: '2. Who is responsible for which data',
        blocks: [
          'The Service processes data of two groups of people, and the Operator’s role differs for each:',
          {
            list: [
              'Data of Service users (psychologists): the Operator is the controller within the meaning of Art. 4(7) GDPR and determines the purposes and means of processing.',
              'Data of the psychologist’s clients entered into the Service: the psychologist is the controller. The Operator acts as a processor (Art. 28 GDPR; an authorised person under Belarusian and Russian law) — it stores and processes this data only on the psychologist’s documented instructions, which are this Policy and the Terms of Use, and solely to run the Service.',
            ],
          },
        ],
      },
      {
        id: 'data',
        title: '3. What data we process',
        blocks: [
          'User data:',
          {
            list: [
              'name, email address, password hash (the password itself is not stored);',
              'settings: time zone, currency, theme, work schedule, services and prices;',
              'subscription and payment information (date, plan, amount, term, payment status; the Service does not receive or store payment card details — they are processed by the payment provider);',
              'information on how the Service is used: which screens are opened and which features are used, active time, device type, where you came from (utm tags, the referring site) — without the content of records or texts you enter;',
              'technical data: IP address and browser information at sign-in, security event log.',
            ],
          },
          'Client data entered by the psychologist:',
          {
            list: [
              'name, contact details, time zone, the client’s request;',
              'session bookings, payments, session packages;',
              'session notes, goals, questionnaire results (e.g. PHQ-9, GAD-7), wellbeing ratings.',
            ],
          },
          'Notes, requests and questionnaire results may contain health information, i.e. special categories of personal data. Such data is processed only to the extent entered by the psychologist and is protected by additional measures (section 6).',
        ],
      },
      {
        id: 'purposes',
        title: '4. Purposes and legal bases',
        blocks: [
          {
            list: [
              'providing the Service and performing the contract with the user (registration, sign-in, storing and displaying data, calculations, reports);',
              'security: protection against unauthorised access, incident investigation, audit log;',
              'managing the subscription and contacting the user about the Service;',
              'developing the Service: our own usage statistics, to understand which features are needed and where the interface is inconvenient;',
              'compliance with legal obligations.',
            ],
          },
          'Legal bases (Art. 6 GDPR): performance of the contract with the user (Art. 6(1)(b)), the Operator’s legitimate interest in keeping the Service secure (Art. 6(1)(f)), compliance with legal obligations (Art. 6(1)(c)) and the user’s consent (Art. 6(1)(a)) where required, including for cross-border transfers.',
          'Usage statistics are processed on the basis of the Operator’s legitimate interest in improving the Service (Art. 6(1)(f) GDPR). They are collected by our own means and stored in our database: no third-party analytics or advertising trackers are used, and the data is not shared with third parties or used for advertising.',
          'Client data, including health information (Art. 9 GDPR), is processed on the psychologist’s instructions. The psychologist, as controller, ensures the legal basis — as a rule, the client’s explicit consent (Art. 9(2)(a) GDPR) or another basis provided by applicable law for providing psychological help.',
          'We do not sell personal data, do not use it for advertising and do not share it with third parties except as described in this Policy.',
        ],
      },
      {
        id: 'clients',
        title: '5. The psychologist’s obligations regarding client data',
        blocks: [
          'A psychologist who enters client data into the Service, as its controller, undertakes to:',
          {
            list: [
              'obtain the client’s informed consent to the processing of their personal data, including health information, and to its storage in a cloud service;',
              'enter only the data necessary for working with the client;',
              'ensure the client’s rights: provide information, correct and delete data on request (the Service offers editing, archiving and deleting the client card for this);',
              'keep professional confidentiality and not share account access with third parties.',
            ],
          },
        ],
      },
      {
        id: 'security',
        title: '6. How we protect data',
        blocks: [
          {
            list: [
              'data is transmitted only over secure connections (TLS);',
              'client names and contacts, requests, notes, questionnaire results, the diary and other texts are stored encrypted in the database (AES-256-GCM); the encryption key is kept separately from the database;',
              'passwords are stored as a strong hash (Argon2id);',
              'sessions are protected by short-lived access tokens and rotating refresh tokens;',
              'Service administrators cannot see the content of users’ records: service statistics are computed without decryption;',
              'administrator actions are recorded in the audit log.',
            ],
          },
        ],
      },
      {
        id: 'hosting',
        title: '7. Hosting and cross-border transfers',
        blocks: [
          'The Service is hosted on the cloud infrastructure of Railway (Railway Corporation, USA). Servers may be located outside the European Economic Area and outside the user’s country. Transfers outside the EEA rely on the European Commission’s standard contractual clauses (Art. 46 GDPR) or other permitted mechanisms.',
          'For users from Belarus and Russia this means a cross-border transfer of personal data, including to countries that may not provide a level of protection considered adequate under their law. By registering you consent to such a transfer. Client data remains encrypted.',
          'The infrastructure provider has no access to the content of encrypted data and processes it only to the extent necessary for hosting.',
          'Payments are processed by Stripe (Stripe Payments Europe, Ltd., Ireland). Stripe receives the email address, the amount, payment method details, and the address and VAT number (if provided) needed for tax calculation, and processes them as an independent controller under its own privacy policy (stripe.com/privacy). The psychologist’s client data is not shared with Stripe.',
        ],
      },
      {
        id: 'retention',
        title: '8. Retention and deletion',
        blocks: [
          {
            list: [
              'data is kept while the user account exists;',
              'after the subscription ends, data is kept in read-only mode until the user deletes the account;',
              'when an account (or individual records) is deleted, the data is removed from the live database immediately;',
              'database backups are kept for 30 days, are encrypted and are used only for disaster recovery; deleted data disappears from backups no later than 30 days later, when those backups expire;',
              'the security log is kept for no longer than 12 months;',
              'detailed usage statistics events are kept for no longer than 13 months and are deleted together with the account;',
              'the user can export all their data at any time (Settings → Data → “Download all data”).',
            ],
          },
        ],
      },
      {
        id: 'cookies',
        title: '9. Cookies and local storage',
        blocks: [
          'The Service uses only strictly necessary means:',
          {
            list: [
              'a cookie with the session refresh token (httpOnly, not accessible to scripts) to keep you signed in;',
              'the browser’s local storage for the chosen theme and language.',
            ],
          },
          'The Service does not use analytics, advertising or third-party tracking cookies.',
        ],
      },
      {
        id: 'rights',
        title: '10. Your rights',
        blocks: [
          'You have the right to:',
          {
            list: [
              'obtain information about the processing of your data;',
              'request rectification, restriction or erasure of your data;',
              'receive your data in a machine-readable format (export);',
              'withdraw consent (this may make further use of the Service impossible);',
              'object to processing based on legitimate interest and request restriction of processing;',
              'lodge a complaint with the supervisory authority: Prezes Urzędu Ochrony Danych Osobowych (UODO), ul. Stawki 2, 00-193 Warszawa, Polska, or with the supervisory authority of your EU country of residence or work.',
            ],
          },
          `To exercise your rights, write to ${EMAIL}. We will reply within the time limits set by law (as a rule, within 15 days). Clients of psychologists should contact their psychologist first regarding their data.`,
        ],
      },
      {
        id: 'local',
        title: '11. Users from Belarus and Russia',
        blocks: [
          'Users from the Republic of Belarus additionally have the rights provided by Law No. 99-Z “On Personal Data Protection”, including the right to appeal against data processing to the National Personal Data Protection Center of the Republic of Belarus.',
          'Users from the Russian Federation additionally have the rights provided by Federal Law No. 152-FZ “On Personal Data”, including the right to contact Roskomnadzor.',
          'Psychologists working with clients from these countries are themselves responsible for complying with local requirements for clients’ consent and for cross-border transfers of their data.',
        ],
      },
      {
        id: 'changes',
        title: '12. Changes to this Policy and contacts',
        blocks: [
          'We may update this Policy. We will announce material changes in the Service and ask you to confirm your consent to the new version.',
          `Operator: ${OPERATOR}. Email: ${EMAIL}.`,
        ],
      },
    ],
  },

  terms: {
    title: 'Terms of Use',
    lead: 'The rules for using PsyNote: subscription, liability and acceptable use.',
    sections: [
      {
        id: 'subject',
        title: '1. Subject',
        blocks: [
          `These Terms are an agreement between the user and ${OPERATOR} (the “Operator”) on access to the PsyNote web application, a tool for running a psychologist’s private practice (clients, bookings, payments, notes, a techniques reference).`,
          'By registering you confirm that you are at least 18 years old and accept these Terms and the Privacy Policy.',
        ],
      },
      {
        id: 'nature',
        title: '2. Nature of the Service',
        blocks: [
          'The Service is a software tool. The Operator does not provide psychological, medical or other professional services and is not responsible for the content of the psychologist’s work with clients. The techniques reference is for information only; the specialist decides whether to use a technique.',
        ],
      },
      {
        id: 'account',
        title: '3. Account',
        blocks: [
          {
            list: [
              'you are responsible for keeping your password safe and for actions taken in your account;',
              'do not share access to your account with third parties;',
              `report any suspected unauthorised access to ${EMAIL}.`,
            ],
          },
        ],
      },
      {
        id: 'subscription',
        title: '4. Trial, subscription and payment',
        blocks: [
          {
            list: [
              'access is provided by subscription; the plans, the length of the trial period and the price of the first month are published on the “Pricing” page and shown before payment;',
              'on registration you get a free trial period with full access to all features, no card needed; after it, until you subscribe, your data is read-only;',
              'the first month of your first subscription is paid at a reduced price when you subscribe; after that the subscription renews automatically on the plan you chose, and you are charged at the start of each billing period until the subscription is cancelled;',
              'prices are shown excluding VAT; VAT and other applicable taxes are added on top at the rate of the buyer’s country and are shown on the checkout page before you confirm the payment; VAT-registered businesses in the EU can enter their VAT number;',
              'payment is accepted by bank card and other methods through the payment provider Stripe; the Operator does not receive or store card details;',
              'you can cancel the subscription at any time in the settings or by writing to the Operator; access remains until the end of the paid period and there will be no further charges;',
              'the Operator will notify you of a price change at least 30 days in advance; the new price applies from the next billing period, and you may cancel the subscription before it applies;',
              'when the subscription ends, data is not deleted: the Service works in read-only mode and data export remains available;',
              'cancellation, the right of withdrawal and refunds are described in the “Cancellation and Refunds” document, which forms part of these Terms.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: '5. Acceptable use',
        blocks: [
          'You must not:',
          {
            list: [
              'enter third parties’ data without a legal basis, including without clients’ consent;',
              'use the Service for unlawful activities;',
              'try to access other people’s data, disrupt the Service or bypass access restrictions;',
              'copy or distribute the Service’s reference materials for commercial purposes.',
            ],
          },
          'If these Terms are breached, the Operator may suspend access to the account, notifying the user in advance where possible. During the suspension the user keeps the right to request an export of their data unless prohibited by law.',
        ],
      },
      {
        id: 'data',
        title: '6. User data',
        blocks: [
          'The rights to the entered data belong to the user. The Operator processes it only to run the Service in accordance with the Privacy Policy. The user may export the data and request deletion of the account at any time.',
        ],
      },
      {
        id: 'liability',
        title: '7. Liability',
        blocks: [
          'The Service is provided “as is”. The Operator takes reasonable measures to keep the Service running and the data safe but does not guarantee uninterrupted operation. The Operator’s liability is limited to the amount paid by the user over the last 3 months, except where such a limitation is not permitted by law.',
          'We recommend exporting your data regularly (Settings → Data).',
        ],
      },
      {
        id: 'final',
        title: '8. Final provisions',
        blocks: [
          'The Operator may amend these Terms by notifying users in the Service. By continuing to use the Service after the changes take effect, you accept the new version.',
          'These Terms are governed by the law of the Republic of Poland. The parties will try to settle disputes through negotiation. Either party, including the Operator, may bring a claim to court; disputes are resolved by the competent court in Warsaw (sąd właściwy dla m.st. Warszawy). A consumer user keeps the protection afforded by the mandatory rules of the law of their country of residence, including the right to sue in the courts of their place of residence where those rules provide for it.',
          `Contacts: ${EMAIL}. Operator: ${OPERATOR}.`,
        ],
      },
    ],
  },

  refund: {
    title: 'Cancellation and Refunds',
    lead: 'How to cancel your subscription and when we refund your money.',
    sections: [
      {
        id: 'prices',
        title: '1. What you pay for',
        blocks: [
          {
            list: [
              'the first month of the subscription — at a reduced price, once per account (the trial period before it is free);',
              'subscription on the plan you chose — renewed automatically until you cancel it;',
              'current prices are on the “Pricing” page. Prices exclude VAT: tax is charged according to the buyer’s country and is shown on the checkout page. The seller is the Operator named in the Terms of Use.',
            ],
          },
        ],
      },
      {
        id: 'cancel',
        title: '2. How to cancel your subscription',
        blocks: [
          {
            list: [
              'you can cancel the subscription at any time: in Settings → Subscription or by writing to ' + EMAIL + ' from the email address your account is registered with;',
              'to avoid paying the full price of the plan, cancel the subscription before the first month ends;',
              'after cancellation, access remains until the end of the period already paid for, and no new charges are made;',
              'when access ends, data is not deleted: the account works in read-only mode and all data can be exported. The account can be deleted separately.',
            ],
          },
        ],
      },
      {
        id: 'withdrawal',
        title: '3. Right of withdrawal (14 days)',
        blocks: [
          `If you are a consumer (including a sole trader for whom the contract is not of a professional nature, in the cases provided for by Polish law), you may withdraw from the contract within ${WITHDRAWAL_DAYS} days of its conclusion without giving any reason. To do so, simply write to ${EMAIL}.`,
          'By subscribing, you ask us to start providing the service immediately, before the withdrawal period expires. Therefore, if you withdraw, we refund the amount paid minus a part proportional to the time during which the Service was available (Art. 35 of the Polish Consumer Rights Act, Art. 14 of Directive 2011/83/EU).',
          'Withdrawing from the contract does not deprive you of the right to export your data.',
        ],
      },
      {
        id: 'refunds',
        title: '4. When we refund money',
        blocks: [
          {
            list: [
              'double or erroneous charge — full refund;',
              'charge after the subscription was cancelled in time — full refund;',
              'the Service was unavailable through the Operator’s fault for more than 72 consecutive hours during a paid period — we refund a part of the fee proportional to the downtime or extend the subscription by that time, at your choice;',
              'withdrawal from the contract within 14 days — as described in section 3.',
            ],
          },
          'In all other cases, the fee for a billing period that has already started is not refunded: you can cancel the subscription, and access will remain until the end of that period. This does not limit the rights granted to you by mandatory consumer protection law.',
        ],
      },
      {
        id: 'how',
        title: '5. How to get a refund',
        blocks: [
          `Write to ${EMAIL} from your account email address and state the date and amount of the payment. We reply within 5 business days. An approved refund is made by the same method as the original payment no later than 14 days from approval; the time until the funds arrive depends on your bank.`,
          'If you dispute a payment through your bank (chargeback) without contacting us first, access to the account may be suspended until the dispute is resolved; your data is retained.',
        ],
      },
      {
        id: 'contacts',
        title: '6. Contacts',
        blocks: [
          `Questions about payments and refunds: ${EMAIL}. Operator: ${OPERATOR}.`,
        ],
      },
    ],
  },
};
