import type { Lang } from '@/shared/i18n';

/**
 * The public guide to the documentation Polish law requires from psychologists. Every statement is
 * taken from the Act of 23 January 2026 on the profession of psychologist and the professional
 * self-government of psychologists (Dz.U. 2026 poz. 187); article numbers are given in the text.
 */

export type Block = string | { list: string[] };

export interface GuideTexts {
  lang: 'pl' | 'uk' | 'ru';
  title: string;
  description: string;
  lead: string;
  updated: string;
  contents: string;
  sections: { id: string; title: string; blocks: Block[] }[];
  cta: { title: string; text: string; button: string; pricing: string };
  disclaimer: string;
  source: string;
}

const SOURCE_URL = 'https://dziennikustaw.gov.pl/D2026000018701.pdf';

const pl: GuideTexts = {
  lang: 'pl',
  title: 'Dokumentacja psychologiczna według nowej ustawy: co musi zawierać i jak ją przechowywać',
  description:
    'Ustawa o zawodzie psychologa z 23 stycznia 2026 r.: od 19 maja 2028 r. każdy psycholog prowadzi dokumentację psychologiczną. Co musi zawierać, ile lat ją przechowywać, kto ma do niej dostęp.',
  lead:
    'Ustawa z dnia 23 stycznia 2026 r. o zawodzie psychologa oraz samorządzie zawodowym psychologów (Dz.U. 2026 poz. 187) wprowadza obowiązkowy Rejestr Psychologów, obowiązkowy samorząd i obowiązek prowadzenia dokumentacji psychologicznej każdego odbiorcy świadczeń. Poniżej to, co ustawa mówi o dokumentacji, z numerami przepisów.',
  updated: 'Stan prawny: Dz.U. 2026 poz. 187, ogłoszona 18 lutego 2026 r.',
  contents: 'Spis treści',
  sections: [
    {
      id: 'kiedy',
      title: 'Od kiedy',
      blocks: [
        'Ustawa wchodzi w życie po upływie 2 lat i 3 miesięcy od dnia ogłoszenia (art. 161), czyli 19 maja 2028 r. Do tego dnia obowiązuje ustawa z 2001 r.',
        'Prawo wykonywania zawodu uzyskuje się z dniem wpisu do Rejestru Psychologów (art. 5 ust. 1), a przynależność do samorządu psychologów jest obowiązkowa (art. 31 ust. 3).',
        'Osoby, które już mają kwalifikacje, składają wniosek o wpis w ciągu 2 lat od wejścia ustawy w życie i w tym czasie mogą wykonywać zawód bez wpisu (art. 147 ust. 1 i 3). Dotyczy to także dyplomów spoza Unii Europejskiej, jeśli zostały uznane w Polsce za równoważne (art. 147 ust. 1 pkt 4).',
      ],
    },
    {
      id: 'co-zawiera',
      title: 'Co musi zawierać dokumentacja',
      blocks: [
        'Dokumentacja psychologiczna to zbiór wszystkich materiałów zebranych w związku z udzielaniem świadczeń psychologicznych (art. 2 pkt 1). Psycholog ma obowiązek ją prowadzić, a dokumentacja jest objęta tajemnicą (art. 28 ust. 1). Zawiera co najmniej (art. 28 ust. 2):',
        {
          list: [
            'dane odbiorcy świadczeń: imię (imiona) i nazwisko, datę urodzenia, adres miejsca zamieszkania, numer PESEL — a gdy go brak, nazwę i numer dokumentu tożsamości oraz państwo, które go wydało;',
            'u małoletniego — imiona, nazwiska i adresy przedstawicieli ustawowych; u osoby ubezwłasnowolnionej — przedstawiciela ustawowego;',
            'imię (imiona) i nazwisko psychologa oraz numer wpisu do Rejestru;',
            'nazwę i adres siedziby podmiotu, w którym udzielono świadczeń;',
            'opis udzielonych świadczeń psychologicznych;',
            'datę sporządzenia i podpis psychologa.',
          ],
        },
      ],
    },
    {
      id: 'jak-dlugo',
      title: 'Jak długo przechowywać',
      blocks: [
        'Dokumentację przechowuje się w postaci papierowej lub elektronicznej przez 5 lat od końca roku kalendarzowego, w którym zakończono udzielanie świadczeń (art. 28 ust. 9). Przykład: ostatnia sesja w marcu 2029 r. — dokumentację przechowujesz do 31 grudnia 2034 r.',
        'Jeśli odbiorcą jest małoletni — 5 lat od końca roku, w którym osiągnął pełnoletność (art. 28 ust. 10).',
        'Po upływie tego okresu dokumentację niszczy się w sposób uniemożliwiający odtworzenie treści i sporządza się protokół (art. 28 ust. 12). Zamiast zniszczenia można ją wydać odbiorcy świadczeń, z wyłączeniem arkuszy testów i notatek roboczych — również z protokołem (art. 28 ust. 13).',
      ],
    },
    {
      id: 'zabezpieczenie',
      title: 'Jak ją zabezpieczyć',
      blocks: [
        'Dokumentację przechowuje się w warunkach chroniących ją przed zniszczeniem, uszkodzeniem lub utratą i uniemożliwiających dostęp osób nieupoważnionych (art. 28 ust. 11). Ustawa wymaga co najmniej (art. 28 ust. 20):',
        {
          list: [
            'dopuszczenia do danych wyłącznie osób pisemnie upoważnionych;',
            'pisemnego zobowiązania tych osób do zachowania tajemnicy;',
            'środków technicznych i organizacyjnych przeciw nadużyciom i nieuprawnionemu dostępowi oraz ich regularnego testowania i doskonalenia.',
          ],
        },
        'Psycholog może powierzyć przetwarzanie danych z dokumentacji innemu podmiotowi na podstawie umowy o powierzeniu przetwarzania danych osobowych (art. 28 ust. 19) — tak działa program, w którym prowadzisz dokumentację.',
      ],
    },
    {
      id: 'dostep',
      title: 'Kto ma do niej dostęp',
      blocks: [
        'Odbiorca świadczeń ma prawo dostępu do swojej dokumentacji — z wyłączeniem arkuszy testów psychologicznych oraz notatek roboczych psychologa o znaczeniu krótkotrwałym (art. 28 ust. 4). Dlatego warto oddzielać opis świadczeń od roboczych notatek.',
        'W przypadku małoletniego lub osoby ubezwłasnowolnionej dokumentację udostępnia się przedstawicielowi ustawowemu; psycholog może odmówić, gdy zagrożone jest dobro odbiorcy (art. 28 ust. 6 i 7).',
        'Dokumentację udostępnia się także sądom i prokuraturom, sądom i rzecznikom dyscyplinarnym oraz organom, na których wniosek udzielono świadczenia (art. 28 ust. 8).',
      ],
    },
    {
      id: 'koniec-praktyki',
      title: 'Gdy kończysz praktykę',
      blocks: [
        'Psycholog, który przestaje udzielać świadczeń, przekazuje dokumentację w sposób zabezpieczony i informuje regionalną radę o miejscu jej przechowywania (art. 28 ust. 14 i 15). Za zgodą odbiorcy dokumentację może przejąć inny psycholog, który go dalej prowadzi (art. 28 ust. 16).',
      ],
    },
    {
      id: 'rozwoj',
      title: 'Rozwój zawodowy',
      blocks: [
        'Psycholog ma obowiązek ustawicznego rozwoju zawodowego w 5-letnich okresach edukacyjnych; jego przebieg dokumentuje karta rozwoju zawodowego prowadzona przez regionalną radę (art. 29). Warto od razu zapisywać szkolenia, superwizje i intervizje z datami.',
      ],
    },
    {
      id: 'psynote',
      title: 'Jak to wygląda w PsyNote',
      blocks: [
        {
          list: [
            'W karcie klienta zapisujesz dane wymagane w art. 28 ust. 2 — osobno od imienia roboczego, które może pozostać kodem lub inicjałami.',
            'Twoje imię i nazwisko, numer wpisu do Rejestru oraz nazwę i adres gabinetu podajesz raz w ustawieniach.',
            'Dokumentacja składa się z notatek po sesjach: data, czas, forma, opis i zastosowane techniki. Zadanie domowe i plan to notatki robocze — dołączasz je tylko wtedy, gdy chcesz.',
            'Jednym kliknięciem drukujesz dokumentację albo zapisujesz ją jako PDF, po polsku, z datą sporządzenia, miejscem na podpis i terminem przechowywania.',
            'Dane klientów są szyfrowane (AES-256), a PsyNote działa jako podmiot przetwarzający dane na Twoje polecenie (art. 28 RODO).',
          ],
        },
      ],
    },
  ],
  cta: {
    title: 'Wypróbuj PsyNote bezpłatnie przez 14 dni',
    text: 'Bez karty. Klienci, sesje, płatności, superwizje i dokumentacja zgodna z nową ustawą w jednym miejscu.',
    button: 'Załóż konto',
    pricing: 'Cennik',
  },
  disclaimer:
    'Ten tekst streszcza przepisy ustawy i nie jest poradą prawną. W konkretnej sytuacji sprawdź pełny tekst ustawy i stanowisko samorządu psychologów.',
  source: 'Pełny tekst ustawy (Dziennik Ustaw, PDF)',
};

const uk: GuideTexts = {
  lang: 'uk',
  title: 'Документація психолога в Польщі за новим законом: що має містити і як зберігати',
  description:
    'Закон Польщі про професію психолога від 23 січня 2026 р.: з 19 травня 2028 р. кожен психолог веде психологічну документацію. Що в ній має бути, скільки зберігати, хто має доступ і що робити з українським дипломом.',
  lead:
    'Закон від 23 січня 2026 р. про професію психолога та професійне самоврядування психологів (Dz.U. 2026 poz. 187) запроваджує обовʼязковий Реєстр психологів, обовʼязкове членство в самоврядуванні та обовʼязок вести психологічну документацію щодо кожного клієнта. Нижче — що закон каже про документацію, з номерами статей.',
  updated: 'Правовий стан: Dz.U. 2026 poz. 187, опубліковано 18 лютого 2026 р.',
  contents: 'Зміст',
  sections: [
    {
      id: 'kiedy',
      title: 'З якого часу',
      blocks: [
        'Закон набирає чинності через 2 роки і 3 місяці від дня опублікування (ст. 161), тобто 19 травня 2028 р. До цього діє закон 2001 р.',
        'Право на професію виникає з дня внесення до Реєстру психологів (ст. 5 ч. 1), а членство в самоврядуванні психологів обовʼязкове (ст. 31 ч. 3).',
        'Ті, хто вже має кваліфікацію, подають заяву про внесення до Реєстру протягом 2 років після набрання законом чинності й у цей час можуть працювати без внесення (ст. 147 ч. 1 і 3). Диплом, виданий поза ЄС, зокрема український, підходить, якщо його визнано в Польщі рівноцінним — тобто після нострифікації (ст. 147 ч. 1 п. 4). Якщо ви ще не нострифікували диплом, на це є час до 2030 року, але процедура в університеті триває місяцями.',
      ],
    },
    {
      id: 'co-zawiera',
      title: 'Що має містити документація',
      blocks: [
        'Психологічна документація — це всі матеріали, зібрані у звʼязку з наданням психологічних послуг (ст. 2 п. 1). Психолог зобовʼязаний її вести, вона становить професійну таємницю (ст. 28 ч. 1). Вона містить щонайменше (ст. 28 ч. 2):',
        {
          list: [
            'дані клієнта: імʼя (імена) та прізвище, дату народження, адресу проживання, номер PESEL — а якщо його немає, назву й номер документа, що посвідчує особу, та країну, яка його видала;',
            'для неповнолітнього — імена, прізвища й адреси законних представників; для недієздатної особи — законного представника;',
            'імʼя та прізвище психолога і номер у Реєстрі;',
            'назву й адресу місця, де надано послуги;',
            'опис наданих психологічних послуг;',
            'дату складання та підпис психолога.',
          ],
        },
      ],
    },
    {
      id: 'jak-dlugo',
      title: 'Скільки зберігати',
      blocks: [
        'Документацію зберігають у паперовому або електронному вигляді 5 років від кінця календарного року, в якому завершилося надання послуг (ст. 28 ч. 9). Приклад: остання сесія в березні 2029 р. — зберігаєте до 31 грудня 2034 р.',
        'Якщо клієнт неповнолітній — 5 років від кінця року, в якому він досяг повноліття (ст. 28 ч. 10).',
        'Після цього документацію знищують так, щоб її не можна було відновити, і складають протокол (ст. 28 ч. 12). Замість знищення її можна видати клієнтові, крім бланків тестів і робочих нотаток, — теж із протоколом (ст. 28 ч. 13).',
      ],
    },
    {
      id: 'zabezpieczenie',
      title: 'Як захистити',
      blocks: [
        'Документацію зберігають в умовах, що захищають від знищення, пошкодження чи втрати й унеможливлюють доступ сторонніх (ст. 28 ч. 11). Закон вимагає щонайменше (ст. 28 ч. 20):',
        {
          list: [
            'допускати до даних лише осіб із письмовим дозволом;',
            'письмового зобовʼязання цих осіб зберігати таємницю;',
            'технічних і організаційних заходів проти зловживань і несанкціонованого доступу, які регулярно перевіряють і вдосконалюють.',
          ],
        },
        'Психолог може доручити обробку даних із документації іншому субʼєкту на підставі договору доручення обробки персональних даних (ст. 28 ч. 19) — так працює програма, в якій ви ведете документацію.',
      ],
    },
    {
      id: 'dostep',
      title: 'Хто має доступ',
      blocks: [
        'Клієнт має право доступу до своєї документації — крім бланків психологічних тестів і робочих нотаток психолога короткочасного значення (ст. 28 ч. 4). Тому варто відокремлювати опис послуг від робочих нотаток.',
        'Для неповнолітнього чи недієздатної особи документацію надають законному представникові; психолог може відмовити, якщо під загрозою благо клієнта (ст. 28 ч. 6 і 7).',
        'Документацію також надають судам і прокуратурі, дисциплінарним судам і речникам та органам, на чий запит надано послугу (ст. 28 ч. 8).',
      ],
    },
    {
      id: 'koniec-praktyki',
      title: 'Якщо ви припиняєте практику',
      blocks: [
        'Психолог, який припиняє надавати послуги, передає документацію захищеним способом і повідомляє регіональну раду, де вона зберігається (ст. 28 ч. 14 і 15). За згодою клієнта документацію може прийняти інший психолог, який далі з ним працює (ст. 28 ч. 16).',
      ],
    },
    {
      id: 'rozwoj',
      title: 'Професійний розвиток',
      blocks: [
        'Психолог зобовʼязаний постійно розвиватися професійно в 5-річних освітніх періодах; їх фіксує картка професійного розвитку, яку веде регіональна рада (ст. 29). Варто вже зараз записувати навчання, супервізії й інтервізії з датами.',
      ],
    },
    {
      id: 'psynote',
      title: 'Як це виглядає в PsyNote',
      blocks: [
        {
          list: [
            'У картці клієнта ви записуєте дані, яких вимагає ст. 28 ч. 2, — окремо від робочого імені, яке може лишатися кодом чи ініціалами.',
            'Своє імʼя, номер у Реєстрі, назву й адресу кабінету вказуєте один раз у налаштуваннях.',
            'Документація складається з нотаток після сесій: дата, час, формат, опис і техніки. Домашнє завдання і план — робочі нотатки, їх додаєте лише за бажанням.',
            'Одним кліком друкуєте документацію або зберігаєте в PDF — польською або мовою інтерфейсу, з датою складання, місцем для підпису й строком зберігання.',
            'Дані клієнтів зашифровані (AES-256), а PsyNote обробляє їх лише за вашим дорученням (ст. 28 GDPR).',
          ],
        },
      ],
    },
  ],
  cta: {
    title: 'Спробуйте PsyNote безкоштовно 14 днів',
    text: 'Без картки. Клієнти, сесії, оплати, супервізії й документація за новим законом — в одному місці, українською.',
    button: 'Зареєструватися',
    pricing: 'Тарифи',
  },
  disclaimer:
    'Цей текст переказує положення закону й не є юридичною консультацією. У конкретній ситуації перевірте повний текст закону та позицію самоврядування психологів.',
  source: 'Повний текст закону польською (Dziennik Ustaw, PDF)',
};

const ru: GuideTexts = {
  lang: 'ru',
  title: 'Документация психолога в Польше по новому закону: что должна содержать и как хранить',
  description:
    'Закон Польши о профессии психолога от 23 января 2026 г.: с 19 мая 2028 г. каждый психолог ведёт психологическую документацию. Что в ней должно быть, сколько хранить, кто имеет доступ и что делать с дипломом не из ЕС.',
  lead:
    'Закон от 23 января 2026 г. о профессии психолога и профессиональном самоуправлении психологов (Dz.U. 2026 poz. 187) вводит обязательный Реестр психологов, обязательное членство в самоуправлении и обязанность вести психологическую документацию по каждому клиенту. Ниже — что закон говорит о документации, с номерами статей.',
  updated: 'Правовое состояние: Dz.U. 2026 poz. 187, опубликован 18 февраля 2026 г.',
  contents: 'Содержание',
  sections: [
    {
      id: 'kiedy',
      title: 'С какого момента',
      blocks: [
        'Закон вступает в силу через 2 года и 3 месяца со дня опубликования (ст. 161), то есть 19 мая 2028 г. До этого действует закон 2001 г.',
        'Право на профессию возникает со дня внесения в Реестр психологов (ст. 5 ч. 1), а членство в самоуправлении психологов обязательно (ст. 31 ч. 3).',
        'Те, у кого уже есть квалификация, подают заявление о внесении в Реестр в течение 2 лет после вступления закона в силу и в это время могут работать без внесения (ст. 147 ч. 1 и 3). Диплом, выданный вне ЕС, подходит, если он признан в Польше равноценным — то есть после нострификации (ст. 147 ч. 1 п. 4). Если диплом ещё не нострифицирован, время есть до 2030 года, но процедура в университете занимает месяцы.',
      ],
    },
    {
      id: 'co-zawiera',
      title: 'Что должна содержать документация',
      blocks: [
        'Психологическая документация — это все материалы, собранные в связи с оказанием психологических услуг (ст. 2 п. 1). Психолог обязан её вести, она составляет профессиональную тайну (ст. 28 ч. 1). Она содержит как минимум (ст. 28 ч. 2):',
        {
          list: [
            'данные клиента: имя (имена) и фамилию, дату рождения, адрес проживания, номер PESEL — а если его нет, название и номер документа, удостоверяющего личность, и страну, которая его выдала;',
            'для несовершеннолетнего — имена, фамилии и адреса законных представителей; для недееспособного — законного представителя;',
            'имя и фамилию психолога и номер в Реестре;',
            'название и адрес места, где оказаны услуги;',
            'описание оказанных психологических услуг;',
            'дату составления и подпись психолога.',
          ],
        },
      ],
    },
    {
      id: 'jak-dlugo',
      title: 'Сколько хранить',
      blocks: [
        'Документацию хранят в бумажном или электронном виде 5 лет с конца календарного года, в котором закончилось оказание услуг (ст. 28 ч. 9). Пример: последняя сессия в марте 2029 г. — храните до 31 декабря 2034 г.',
        'Если клиент несовершеннолетний — 5 лет с конца года, в котором он достиг совершеннолетия (ст. 28 ч. 10).',
        'После этого документацию уничтожают так, чтобы её нельзя было восстановить, и составляют протокол (ст. 28 ч. 12). Вместо уничтожения её можно выдать клиенту, кроме бланков тестов и рабочих заметок, — тоже с протоколом (ст. 28 ч. 13).',
      ],
    },
    {
      id: 'zabezpieczenie',
      title: 'Как защитить',
      blocks: [
        'Документацию хранят в условиях, защищающих от уничтожения, повреждения или утраты и исключающих доступ посторонних (ст. 28 ч. 11). Закон требует как минимум (ст. 28 ч. 20):',
        {
          list: [
            'допускать к данным только лиц с письменным разрешением;',
            'письменного обязательства этих лиц хранить тайну;',
            'технических и организационных мер против злоупотреблений и несанкционированного доступа, которые регулярно проверяют и улучшают.',
          ],
        },
        'Психолог может поручить обработку данных из документации другому субъекту на основании договора поручения обработки персональных данных (ст. 28 ч. 19) — так работает программа, в которой вы ведёте документацию.',
      ],
    },
    {
      id: 'dostep',
      title: 'У кого есть доступ',
      blocks: [
        'Клиент имеет право доступа к своей документации — кроме бланков психологических тестов и рабочих заметок психолога кратковременного значения (ст. 28 ч. 4). Поэтому описание услуг стоит отделять от рабочих заметок.',
        'Для несовершеннолетнего или недееспособного документацию предоставляют законному представителю; психолог может отказать, если под угрозой благо клиента (ст. 28 ч. 6 и 7).',
        'Документацию также предоставляют судам и прокуратуре, дисциплинарным судам и представителям и органам, по чьему запросу оказана услуга (ст. 28 ч. 8).',
      ],
    },
    {
      id: 'koniec-praktyki',
      title: 'Если вы прекращаете практику',
      blocks: [
        'Психолог, который прекращает оказывать услуги, передаёт документацию защищённым способом и сообщает региональному совету, где она хранится (ст. 28 ч. 14 и 15). С согласия клиента документацию может принять другой психолог, который продолжает с ним работать (ст. 28 ч. 16).',
      ],
    },
    {
      id: 'rozwoj',
      title: 'Профессиональное развитие',
      blocks: [
        'Психолог обязан непрерывно развиваться профессионально в 5-летних образовательных периодах; их фиксирует карта профессионального развития, которую ведёт региональный совет (ст. 29). Стоит уже сейчас записывать обучение, супервизии и интервизии с датами.',
      ],
    },
    {
      id: 'psynote',
      title: 'Как это выглядит в PsyNote',
      blocks: [
        {
          list: [
            'В карточке клиента вы записываете данные, которые требует ст. 28 ч. 2, — отдельно от рабочего имени, которое может оставаться кодом или инициалами.',
            'Своё имя, номер в Реестре, название и адрес кабинета указываете один раз в настройках.',
            'Документация собирается из заметок после сессий: дата, время, формат, описание и техники. Домашнее задание и план — рабочие заметки, их добавляете только по желанию.',
            'Одним кликом печатаете документацию или сохраняете в PDF — на польском или на языке интерфейса, с датой составления, местом для подписи и сроком хранения.',
            'Данные клиентов зашифрованы (AES-256), а PsyNote обрабатывает их только по вашему поручению (ст. 28 GDPR).',
          ],
        },
      ],
    },
  ],
  cta: {
    title: 'Попробуйте PsyNote бесплатно 14 дней',
    text: 'Без карты. Клиенты, сессии, оплаты, супервизии и документация по новому закону — в одном месте.',
    button: 'Зарегистрироваться',
    pricing: 'Тарифы',
  },
  disclaimer:
    'Этот текст пересказывает положения закона и не является юридической консультацией. В конкретной ситуации проверьте полный текст закона и позицию самоуправления психологов.',
  source: 'Полный текст закона на польском (Dziennik Ustaw, PDF)',
};

export const GUIDE_SOURCE_URL = SOURCE_URL;

/** The guide in the interface language; languages without a version get the Polish original. */
export function guideTexts(lang: Lang): GuideTexts {
  if (lang === 'uk') return uk;
  if (lang === 'ru') return ru;
  return pl;
}
