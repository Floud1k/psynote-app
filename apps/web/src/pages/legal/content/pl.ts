import { WITHDRAWAL_DAYS } from '@psynote/contracts';
import type { LegalTexts } from './types';


const OPERATOR = 'Lets Improove, ul. Dzielna 72 lok. 15, 01-029 Warszawa, Polska, NIP: PL5214111745';
const EMAIL = 'hlebishenko@gmail.com';

export const pl: LegalTexts = {
  ui: {
    version: 'Wersja z',
    back: 'Wstecz',
    otherDoc: {
      privacy: 'Polityka prywatności',
      terms: 'Regulamin',
      refund: 'Rezygnacja i zwroty',
      pricing: 'Cennik',
    },
    contents: 'Spis treści',
  },

  privacy: {
    title: 'Polityka prywatności',
    lead: 'Jak PsyNote przetwarza i chroni dane osobowe psychologów i ich klientów.',
    sections: [
      {
        id: 'general',
        title: '1. Postanowienia ogólne',
        blocks: [
          `Niniejsza Polityka opisuje przetwarzanie danych osobowych w aplikacji internetowej PsyNote („Serwis”) — notatniku online do prowadzenia prywatnej praktyki psychologicznej. Operatorem Serwisu jest ${OPERATOR} („Operator”, „my”).`,
          'Podstawowe ramy prawne przetwarzania stanowią ogólne rozporządzenie Unii Europejskiej o ochronie danych (rozporządzenie (UE) 2016/679, RODO) oraz prawo Rzeczypospolitej Polskiej. W odniesieniu do Użytkowników z Republiki Białorusi i Federacji Rosyjskiej uwzględniono dodatkowo ustawę Republiki Białorusi z dnia 7 maja 2021 r. nr 99-Z „O ochronie danych osobowych” oraz ustawę federalną Federacji Rosyjskiej z dnia 27 lipca 2006 r. nr 152-FZ „O danych osobowych” (sekcja 11).',
          'Rejestrując się i korzystając z Serwisu, potwierdzasz zapoznanie się z Polityką i wyrażasz zgodę na przetwarzanie Twoich danych osobowych na opisanych warunkach.',
        ],
      },
      {
        id: 'roles',
        title: '2. Kto odpowiada za jakie dane',
        blocks: [
          'Serwis przetwarza dane dwóch kategorii osób, a rola Operatora wobec każdej z nich jest inna:',
          {
            list: [
              'Dane Użytkowników Serwisu (psychologów): Operator jest administratorem danych w rozumieniu art. 4 pkt 7 RODO i określa cele oraz sposoby ich przetwarzania.',
              'Dane klientów psychologa, które psycholog wprowadza do Serwisu: administratorem danych jest psycholog. Operator działa jako podmiot przetwarzający (art. 28 RODO; „osoba upoważniona” w rozumieniu przepisów Białorusi i Rosji) — przechowuje i przetwarza te dane wyłącznie na udokumentowane polecenie psychologa, którym są niniejsza Polityka i Regulamin, i wyłącznie w celu działania Serwisu.',
            ],
          },
        ],
      },
      {
        id: 'data',
        title: '3. Jakie dane przetwarzamy',
        blocks: [
          'Dane Użytkownika:',
          {
            list: [
              'imię, adres e-mail, skrót (hash) hasła (samo hasło nie jest przechowywane);',
              'ustawienia: strefa czasowa, waluta, motyw graficzny, harmonogram pracy, usługi i ceny;',
              'informacje o subskrypcji i płatnościach (data, plan, kwota, okres, status płatności; Serwis nie otrzymuje ani nie przechowuje danych kart płatniczych — przetwarza je dostawca usług płatniczych);',
              'informacje o korzystaniu z Serwisu: które ekrany są otwierane i z których funkcji się korzysta, czas aktywności, typ urządzenia, źródło wejścia (tagi utm, strona odsyłająca) — bez treści zapisów i tekstów, które wprowadzasz;',
              'dane techniczne: adres IP i informacje o przeglądarce przy logowaniu, dziennik zdarzeń bezpieczeństwa.',
            ],
          },
          'Dane klientów wprowadzane przez psychologa:',
          {
            list: [
              'imię, dane kontaktowe, strefa czasowa, problem zgłaszany przez klienta;',
              'zapisy na sesje, płatności, pakiety spotkań;',
              'notatki z sesji, cele, wyniki kwestionariuszy (np. PHQ-9, GAD-7), oceny samopoczucia.',
            ],
          },
          'Notatki, zgłaszane problemy i wyniki kwestionariuszy mogą zawierać informacje o zdrowiu, czyli szczególne kategorie danych osobowych. Dane te są przetwarzane wyłącznie w zakresie, w jakim wprowadza je psycholog, i chronione dodatkowymi środkami (sekcja 6).',
        ],
      },
      {
        id: 'purposes',
        title: '4. Cele i podstawy prawne',
        blocks: [
          {
            list: [
              'świadczenie Serwisu i wykonanie umowy z Użytkownikiem (rejestracja, logowanie, przechowywanie i wyświetlanie danych, rozliczenia, raporty);',
              'zapewnienie bezpieczeństwa: ochrona przed nieuprawnionym dostępem, wyjaśnianie incydentów, dziennik audytu;',
              'obsługa subskrypcji i kontakt z Użytkownikiem w sprawach działania Serwisu;',
              'rozwój Serwisu: własne statystyki korzystania, aby rozumieć, które funkcje są potrzebne i gdzie interfejs jest niewygodny;',
              'wypełnianie wymogów prawa.',
            ],
          },
          'Podstawy prawne (art. 6 RODO): wykonanie umowy z Użytkownikiem (art. 6 ust. 1 lit. b), prawnie uzasadniony interes Operatora polegający na zapewnieniu bezpieczeństwa Serwisu (art. 6 ust. 1 lit. f), wypełnienie obowiązków prawnych (art. 6 ust. 1 lit. c) oraz zgoda Użytkownika (art. 6 ust. 1 lit. a) — tam, gdzie jest wymagana, w tym na przekazywanie danych za granicę.',
          'Statystyki korzystania są przetwarzane na podstawie prawnie uzasadnionego interesu Operatora w ulepszaniu Serwisu (art. 6 ust. 1 lit. f RODO). Zbieramy je własnymi środkami i przechowujemy w naszej bazie danych: nie używamy zewnętrznych systemów analitycznych ani trackerów reklamowych, a dane nie są przekazywane osobom trzecim ani wykorzystywane do reklamy.',
          'Dane klientów, w tym informacje o zdrowiu (art. 9 RODO), są przetwarzane na polecenie psychologa. Podstawę prawną zapewnia psycholog jako administrator danych — z reguły jest to wyraźna zgoda klienta (art. 9 ust. 2 lit. a RODO) lub inna podstawa przewidziana przez właściwe prawo w związku ze świadczeniem pomocy psychologicznej.',
          'Nie sprzedajemy danych osobowych, nie wykorzystujemy ich do celów reklamowych i nie przekazujemy ich osobom trzecim, z wyjątkiem przypadków wskazanych w Polityce.',
        ],
      },
      {
        id: 'clients',
        title: '5. Obowiązki psychologa w zakresie danych klientów',
        blocks: [
          'Psycholog, który wprowadza dane klientów do Serwisu, jako ich administrator zobowiązuje się:',
          {
            list: [
              'uzyskać od klienta świadomą zgodę na przetwarzanie jego danych osobowych, w tym informacji o zdrowiu, oraz na ich przechowywanie w usłudze chmurowej;',
              'wprowadzać wyłącznie dane niezbędne do pracy z klientem;',
              'zapewniać realizację praw klienta: udzielać informacji, poprawiać i usuwać dane na jego żądanie (Serwis udostępnia w tym celu edycję, archiwizację i usuwanie karty klienta);',
              'przestrzegać tajemnicy zawodowej i nie udostępniać dostępu do konta osobom trzecim.',
            ],
          },
        ],
      },
      {
        id: 'security',
        title: '6. Jak chronimy dane',
        blocks: [
          {
            list: [
              'dane są przesyłane wyłącznie za pośrednictwem szyfrowanego połączenia (TLS);',
              'imiona i dane kontaktowe klientów, zgłaszane problemy, notatki, wyniki kwestionariuszy, dziennik i inne teksty są przechowywane w bazie danych w postaci zaszyfrowanej (AES-256-GCM); klucz szyfrowania jest przechowywany oddzielnie od bazy danych;',
              'hasła są przechowywane w postaci silnego skrótu (Argon2id);',
              'sesje są chronione krótkotrwałymi tokenami dostępu i rotowanymi tokenami odświeżania;',
              'administratorzy Serwisu nie widzą treści wpisów Użytkowników: statystyki techniczne są tworzone bez odszyfrowywania danych;',
              'działania administratorów są rejestrowane w dzienniku audytu.',
            ],
          },
        ],
      },
      {
        id: 'hosting',
        title: '7. Przechowywanie i przekazywanie danych za granicę',
        blocks: [
          'Serwis jest hostowany w infrastrukturze chmurowej dostawcy Railway (Railway Corporation, USA). Serwery mogą znajdować się poza Europejskim Obszarem Gospodarczym i poza krajem Użytkownika. Przekazywanie danych poza EOG odbywa się na podstawie standardowych klauzul umownych Komisji Europejskiej (art. 46 RODO) lub innych dopuszczalnych mechanizmów.',
          'Dla Użytkowników z Białorusi i Rosji oznacza to transgraniczne przekazywanie danych osobowych, w tym do państw, które mogą nie zapewniać poziomu ochrony uznawanego za odpowiedni w świetle ich prawa. Rejestrując się, wyrażasz zgodę na takie przekazywanie. Dane klientów są przy tym przechowywane w postaci zaszyfrowanej.',
          'Dostawca infrastruktury nie ma dostępu do treści zaszyfrowanych danych i przetwarza je wyłącznie w zakresie niezbędnym do hostingu.',
          'Płatności obsługuje Stripe (Stripe Payments Europe, Ltd., Irlandia). Stripe otrzymuje adres e-mail, kwotę, dane instrumentu płatniczego, a także adres i numer VAT (jeśli został podany) niezbędne do naliczenia podatku, i przetwarza je jako odrębny administrator danych zgodnie z własną polityką prywatności (stripe.com/privacy). Dane klientów psychologa nie są przekazywane do Stripe.',
        ],
      },
      {
        id: 'retention',
        title: '8. Okresy przechowywania i usuwanie danych',
        blocks: [
          {
            list: [
              'dane są przechowywane przez cały okres istnienia konta Użytkownika;',
              'po zakończeniu subskrypcji dane są zachowywane w trybie „tylko do odczytu”, dopóki Użytkownik nie usunie konta;',
              'po usunięciu konta (lub poszczególnych wpisów) dane są natychmiast usuwane z produkcyjnej bazy danych;',
              'kopie zapasowe bazy danych są przechowywane przez 30 dni, są zaszyfrowane i wykorzystywane wyłącznie do przywracania danych po awariach; usunięte dane znikają z kopii zapasowych najpóźniej po 30 dniach, wraz z upływem okresu przechowywania tych kopii;',
              'dziennik bezpieczeństwa jest przechowywany nie dłużej niż 12 miesięcy;',
              'szczegółowe zdarzenia statystyk korzystania są przechowywane nie dłużej niż 13 miesięcy i usuwane razem z kontem;',
              'Użytkownik może w każdej chwili pobrać wszystkie swoje dane (Ustawienia → Dane → „Pobierz wszystkie dane”).',
            ],
          },
        ],
      },
      {
        id: 'cookies',
        title: '9. Pliki cookie i pamięć lokalna',
        blocks: [
          'Serwis korzysta wyłącznie z technicznie niezbędnych mechanizmów:',
          {
            list: [
              'pliku cookie z tokenem odświeżania sesji (httpOnly, niedostępny dla skryptów), aby utrzymać Twoje zalogowanie;',
              'pamięci lokalnej przeglądarki — do zapamiętania wybranego motywu graficznego i języka.',
            ],
          },
          'Serwis nie używa analitycznych, reklamowych ani śledzących plików cookie podmiotów zewnętrznych.',
        ],
      },
      {
        id: 'rights',
        title: '10. Twoje prawa',
        blocks: [
          'Masz prawo:',
          {
            list: [
              'uzyskać informacje o przetwarzaniu Twoich danych;',
              'żądać sprostowania, zablokowania lub usunięcia danych;',
              'otrzymać swoje dane w formacie nadającym się do odczytu maszynowego (eksport);',
              'wycofać zgodę na przetwarzanie (może to uniemożliwić dalsze korzystanie z Serwisu);',
              'wnieść sprzeciw wobec przetwarzania opartego na prawnie uzasadnionym interesie oraz żądać ograniczenia przetwarzania;',
              'wnieść skargę do organu nadzorczego: Prezesa Urzędu Ochrony Danych Osobowych (Prezes UODO), ul. Stawki 2, 00-193 Warszawa, Polska, lub do organu nadzorczego w państwie UE, w którym mieszkasz lub pracujesz.',
            ],
          },
          `Aby skorzystać ze swoich praw, napisz na adres ${EMAIL}. Odpowiemy w terminach przewidzianych przepisami (z reguły w ciągu 15 dni). Klienci psychologów w sprawach swoich danych zwracają się w pierwszej kolejności do swojego psychologa.`,
        ],
      },
      {
        id: 'local',
        title: '11. Użytkownicy z Białorusi i Rosji',
        blocks: [
          'Użytkownikom z Republiki Białorusi przysługują dodatkowo prawa przewidziane w ustawie nr 99-Z „O ochronie danych osobowych”, w tym prawo do zaskarżenia czynności przetwarzania danych do Narodowego Centrum Ochrony Danych Osobowych Republiki Białorusi.',
          'Użytkownikom z Federacji Rosyjskiej przysługują dodatkowo prawa przewidziane w ustawie federalnej nr 152-FZ „O danych osobowych”, w tym prawo do zwrócenia się do Roskomnadzoru.',
          'Psycholodzy pracujący z klientami z tych państw samodzielnie zapewniają zgodność z wymogami prawa lokalnego dotyczącymi zgody klientów i transgranicznego przekazywania ich danych.',
        ],
      },
      {
        id: 'changes',
        title: '12. Zmiany Polityki i kontakt',
        blocks: [
          'Możemy aktualizować Politykę. O istotnych zmianach poinformujemy w Serwisie i poprosimy o potwierdzenie akceptacji nowej wersji.',
          `Operator: ${OPERATOR}. Adres e-mail: ${EMAIL}.`,
        ],
      },
    ],
  },

  terms: {
    title: 'Regulamin',
    lead: 'Zasady korzystania z PsyNote: subskrypcja, odpowiedzialność i dopuszczalne korzystanie.',
    sections: [
      {
        id: 'subject',
        title: '1. Przedmiot',
        blocks: [
          `Niniejszy Regulamin stanowi umowę między Użytkownikiem a ${OPERATOR} („Operator”) o udostępnienie aplikacji internetowej PsyNote — narzędzia do prowadzenia prywatnej praktyki psychologicznej (klienci, zapisy, płatności, notatki, katalog technik).`,
          'Rejestrując się, potwierdzasz, że masz ukończone 18 lat i akceptujesz Regulamin oraz Politykę prywatności.',
        ],
      },
      {
        id: 'nature',
        title: '2. Charakter Serwisu',
        blocks: [
          'Serwis jest narzędziem programistycznym. Operator nie świadczy usług psychologicznych, medycznych ani innych usług profesjonalnych i nie ponosi odpowiedzialności za treść pracy psychologa z klientami. Katalog technik ma charakter informacyjny; decyzję o zastosowaniu technik podejmuje specjalista.',
        ],
      },
      {
        id: 'account',
        title: '3. Konto',
        blocks: [
          {
            list: [
              'odpowiadasz za bezpieczeństwo hasła i za działania wykonywane na Twoim koncie;',
              'nie udostępniaj dostępu do konta osobom trzecim;',
              `podejrzenie nieuprawnionego dostępu zgłoś na adres ${EMAIL}.`,
            ],
          },
        ],
      },
      {
        id: 'subscription',
        title: '4. Okres próbny, subskrypcja i płatności',
        blocks: [
          {
            list: [
              'dostęp jest udzielany w ramach subskrypcji; plany, czas trwania okresu próbnego oraz cena pierwszego miesiąca są opublikowane na stronie „Cennik” i wyświetlane przed dokonaniem płatności;',
              'przy rejestracji otrzymujesz bezpłatny okres próbny z pełnym dostępem do wszystkich funkcji, karta nie jest potrzebna; po nim, dopóki nie wykupisz subskrypcji, dane są dostępne tylko do odczytu;',
              'pierwszy miesiąc pierwszej subskrypcji jest opłacany przy jej zakupie po obniżonej cenie; następnie subskrypcja jest automatycznie przedłużana w wybranym planie, a opłata jest pobierana na początku każdego okresu rozliczeniowego, dopóki subskrypcja nie zostanie anulowana;',
              'ceny są podane jako ceny netto (bez VAT); podatek VAT i inne mające zastosowanie podatki są doliczane według stawki właściwej dla kraju nabywcy i wyświetlane na stronie płatności przed jej potwierdzeniem; czynni podatnicy VAT z UE mogą podać swój numer VAT;',
              'płatności są przyjmowane kartami płatniczymi i innymi metodami za pośrednictwem dostawcy usług płatniczych Stripe; Operator nie otrzymuje ani nie przechowuje danych kart;',
              'subskrypcję można anulować w każdej chwili w ustawieniach lub wiadomością do Operatora; dostęp zostaje zachowany do końca opłaconego okresu, kolejne opłaty nie będą pobierane;',
              'o zmianie ceny Operator informuje z co najmniej 30-dniowym wyprzedzeniem; nowa cena obowiązuje od następnego okresu rozliczeniowego, a Ty możesz anulować subskrypcję przed jej zastosowaniem;',
              'po zakończeniu subskrypcji dane nie są usuwane: Serwis działa w trybie „tylko do odczytu”, a eksport danych pozostaje dostępny;',
              'zasady anulowania, prawo odstąpienia od umowy i zwrot środków opisuje dokument „Rezygnacja i zwroty”, który stanowi integralną część niniejszego Regulaminu.',
            ],
          },
        ],
      },
      {
        id: 'use',
        title: '5. Dopuszczalne korzystanie',
        blocks: [
          'Zabronione jest:',
          {
            list: [
              'wprowadzanie danych osób trzecich bez podstawy prawnej, w tym bez zgody klientów;',
              'wykorzystywanie Serwisu do działań niezgodnych z prawem;',
              'podejmowanie prób uzyskania dostępu do cudzych danych, zakłócanie działania Serwisu, obchodzenie ograniczeń dostępu;',
              'kopiowanie i rozpowszechnianie materiałów referencyjnych Serwisu w celach komercyjnych.',
            ],
          },
          'W razie naruszenia niniejszego Regulaminu Operator może zawiesić dostęp do konta, w miarę możliwości uprzednio powiadamiając Użytkownika. W okresie zawieszenia Użytkownik zachowuje prawo do żądania eksportu swoich danych, o ile nie zabrania tego prawo.',
        ],
      },
      {
        id: 'data',
        title: '6. Dane Użytkownika',
        blocks: [
          'Prawa do wprowadzonych danych przysługują Użytkownikowi. Operator przetwarza je wyłącznie w celu działania Serwisu, zgodnie z Polityką prywatności. Użytkownik może w każdej chwili pobrać swoje dane i zażądać usunięcia konta.',
        ],
      },
      {
        id: 'liability',
        title: '7. Odpowiedzialność',
        blocks: [
          'Serwis jest udostępniany w stanie „takim, jaki jest”. Operator podejmuje rozsądne działania w celu zapewnienia nieprzerwanego działania Serwisu i bezpieczeństwa danych, lecz nie gwarantuje braku awarii. Odpowiedzialność Operatora jest ograniczona do kwoty zapłaconej przez Użytkownika w ciągu ostatnich 3 miesięcy, z wyjątkiem przypadków, w których takie ograniczenie jest niedopuszczalne w świetle prawa.',
          'Zalecamy regularne pobieranie danych (Ustawienia → Dane).',
        ],
      },
      {
        id: 'final',
        title: '8. Postanowienia końcowe',
        blocks: [
          'Operator może zmieniać Regulamin, powiadamiając o tym Użytkowników w Serwisie. Kontynuując korzystanie z Serwisu po wejściu zmian w życie, akceptujesz nową wersję.',
          'Do Regulaminu stosuje się prawo Rzeczypospolitej Polskiej. Strony dążą do polubownego rozwiązywania sporów w drodze negocjacji. Każda ze stron, w tym Operator, ma prawo wystąpić na drogę sądową; spory rozpoznaje sąd właściwy dla m.st. Warszawy. Użytkownik będący konsumentem zachowuje przy tym ochronę przyznaną mu przez bezwzględnie obowiązujące przepisy prawa państwa jego zamieszkania, w tym prawo do wniesienia sprawy do sądu właściwego dla miejsca swojego zamieszkania, jeżeli przepisy te tak stanowią.',
          `Kontakt: ${EMAIL}. Operator: ${OPERATOR}.`,
        ],
      },
    ],
  },

  refund: {
    title: 'Rezygnacja i zwroty',
    lead: 'Jak anulować subskrypcję i w jakich przypadkach zwracamy pieniądze.',
    sections: [
      {
        id: 'prices',
        title: '1. Za co płacisz',
        blocks: [
          {
            list: [
              'pierwszy miesiąc subskrypcji — po obniżonej cenie, jednorazowo dla każdego konta (okres próbny przed nim jest bezpłatny);',
              'subskrypcja w wybranym planie — przedłużana automatycznie, dopóki jej nie anulujesz;',
              'aktualne ceny są podane na stronie „Cennik”. Ceny są cenami netto (bez VAT): podatek VAT naliczany jest według stawki kraju nabywcy i widoczny na stronie płatności. Sprzedawcą jest Operator wskazany w Regulaminie.',
            ],
          },
        ],
      },
      {
        id: 'cancel',
        title: '2. Jak anulować subskrypcję',
        blocks: [
          {
            list: [
              'subskrypcję można anulować w każdej chwili: w sekcji Ustawienia → Subskrypcja lub wiadomością na adres ' + EMAIL + ' wysłaną z adresu, na który zarejestrowane jest konto;',
              'aby nie płacić pełnej ceny planu, anuluj subskrypcję przed końcem pierwszego miesiąca;',
              'po anulowaniu dostęp zostaje zachowany do końca już opłaconego okresu, kolejne opłaty nie są pobierane;',
              'po wygaśnięciu dostępu dane nie są usuwane: konto działa w trybie „tylko do odczytu” i można pobrać wszystkie dane. Konto można usunąć osobno.',
            ],
          },
        ],
      },
      {
        id: 'withdrawal',
        title: '3. Prawo odstąpienia od umowy (14 dni)',
        blocks: [
          `Jeśli jesteś konsumentem (w tym przedsiębiorcą na prawach konsumenta, tj. osobą fizyczną prowadzącą działalność gospodarczą, dla której umowa nie ma charakteru zawodowego, w przypadkach przewidzianych prawem polskim), możesz odstąpić od umowy w terminie ${WITHDRAWAL_DAYS} dni od dnia jej zawarcia bez podawania przyczyny. Wystarczy w tym celu napisać na adres ${EMAIL}.`,
          'Wykupując subskrypcję, żądasz rozpoczęcia świadczenia usługi od razu, przed upływem terminu do odstąpienia od umowy. Dlatego w przypadku odstąpienia zwracamy zapłaconą kwotę pomniejszoną o część proporcjonalną do okresu, w którym Serwis był dostępny (art. 35 ustawy z dnia 30 maja 2014 r. o prawach konsumenta, art. 14 dyrektywy 2011/83/UE).',
          'Odstąpienie od umowy nie pozbawia Cię prawa do pobrania swoich danych.',
        ],
      },
      {
        id: 'refunds',
        title: '4. Kiedy zwracamy pieniądze',
        blocks: [
          {
            list: [
              'podwójne lub błędne obciążenie — zwracamy całą kwotę;',
              'obciążenie po terminowym anulowaniu subskrypcji — zwracamy całą kwotę;',
              'Serwis był niedostępny z winy Operatora dłużej niż 72 godziny bez przerwy w opłaconym okresie — zwracamy część opłaty proporcjonalną do czasu niedostępności lub, według Twojego wyboru, przedłużamy subskrypcję o ten okres;',
              'odstąpienie od umowy w terminie 14 dni — zgodnie z sekcją 3.',
            ],
          },
          'W pozostałych przypadkach opłata za rozpoczęty już okres rozliczeniowy nie podlega zwrotowi: możesz anulować subskrypcję, a dostęp zostanie zachowany do końca tego okresu. Nie ogranicza to praw przysługujących Ci na podstawie bezwzględnie obowiązujących przepisów o ochronie konsumentów.',
        ],
      },
      {
        id: 'how',
        title: '5. Jak uzyskać zwrot',
        blocks: [
          `Napisz na adres ${EMAIL} z adresu przypisanego do konta, podając datę i kwotę płatności. Odpowiadamy w ciągu 5 dni roboczych. Zatwierdzony zwrot jest realizowany przy użyciu tej samej metody płatności, której użyto do zapłaty, nie później niż w ciągu 14 dni od dnia zatwierdzenia; termin zaksięgowania środków zależy od banku.`,
          'Jeśli zakwestionujesz płatność w banku (chargeback) bez wcześniejszego kontaktu z nami, dostęp do konta może zostać zawieszony do czasu rozstrzygnięcia sporu; dane zostają przy tym zachowane.',
        ],
      },
      {
        id: 'contacts',
        title: '6. Kontakt',
        blocks: [`Pytania dotyczące płatności i zwrotów: ${EMAIL}. Operator: ${OPERATOR}.`],
      },
    ],
  },
};
