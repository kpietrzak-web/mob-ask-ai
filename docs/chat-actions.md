<!-- GENERATED FILE — do not edit by hand.
     Source: chatActions.config.json. Regenerate: npm run generate:actions-doc -->

# Akcje czatu AI — tryby wykonania wg poziomu automatyzacji

Wygenerowane z `chatActions.config.json` (wersja 1).

**Mechanizm wyzwolenia** (`direct` / `proposal`) jest niezależny od tabeli — decyduje o nim model na podstawie wypowiedzi użytkownika. Tabela opisuje **tryb wykonania** wybierany z configu wg aktywnego poziomu automatyzacji.

Poziomy automatyzacji: `more_automation` (w zadaniu: `full_automation`), `balanced`, `more_control` (w zadaniu: `full_control`).

Tryby wykonania:
- `self_execute` — czat wykonuje akcję sam (serwer zapisuje lub aplikacja wykonuje intent); w czacie pojawia się tylko wynik.
- `confirm` — aplikacja pokazuje bottom sheet z podsumowaniem; użytkownik klika „Potwierdź”, dopiero wtedy akcja się wykonuje.
- `in_app_redirect` — aplikacja otwiera wypełniony formularz / właściwy ekran; użytkownik kończy sam.

| Akcja | Kategoria | full_automation | balanced | full_control |
| --- | --- | --- | --- | --- |
| **Wystawienie faktury**<br>`create_invoice` | key | confirm | confirm | in_app_redirect |
| **Dodanie kontrahenta**<br>`create_contractor` | key | self_execute | confirm | in_app_redirect |
| **Dodanie konta bankowego**<br>`add_bank_account` | key | in_app_redirect | in_app_redirect | in_app_redirect |
| **Wysłanie faktury e-mailem**<br>`send_invoice` | basic | self_execute | self_execute | in_app_redirect |
| **Wysłanie przypomnienia o płatności**<br>`send_invoice_reminder` | basic | self_execute | self_execute | in_app_redirect |
| **Wysłanie duplikatu faktury**<br>`send_invoice_duplicate` | basic | self_execute | self_execute | in_app_redirect |
| **Pobranie PDF faktury**<br>`download_income_pdf` | basic | self_execute | self_execute | in_app_redirect |
| **Zaksięgowanie faktury**<br>`mark_invoice_as_accounted` | key | self_execute | confirm | in_app_redirect |
| **Oznaczenie faktury jako opłaconej**<br>`mark_invoice_as_paid` | key | in_app_redirect | in_app_redirect | in_app_redirect |
| **Cofnięcie księgowania faktury**<br>`unaccount_invoice` | key | self_execute | confirm | in_app_redirect |
| **Zgłoszenie miesiąca do zamknięcia**<br>`approve_month` | key | self_execute | confirm | in_app_redirect |
| **Edycja faktury**<br>`edit_income` | key | confirm | confirm | in_app_redirect |
| **Edycja kontrahenta**<br>`edit_contractor` | basic | in_app_redirect | in_app_redirect | in_app_redirect |
| **Oznaczenie zadania jako wykonane**<br>`complete_task` | basic | self_execute | confirm | in_app_redirect |
| **Ustawienie filtrów listy**<br>`set_filters` | basic | in_app_redirect | in_app_redirect | in_app_redirect |
| **Zgłoszenie błędu / sugestii**<br>`submit_bug_report` | basic | self_execute | self_execute | in_app_redirect |
| **Zmiana języka aplikacji**<br>`change_language` | basic | self_execute | self_execute | in_app_redirect |
| **Zmiana kodu PIN**<br>`change_pin` | basic | in_app_redirect | in_app_redirect | in_app_redirect |
| **Ustawienia faktur**<br>`show_invoice_settings` | basic | in_app_redirect | in_app_redirect | in_app_redirect |
| **Program poleceń**<br>`show_referral` | basic | in_app_redirect | in_app_redirect | in_app_redirect |

## Uzasadnienie doboru trybów

- **Wystawienie faktury** (`create_invoice`): Faktura dostaje numer z sekwencji i trafia do ksiąg — nieodwracalna, więc nawet na maksymalnej automatyzacji wymaga potwierdzenia w bottom sheecie. Przy pełnej kontroli zawsze otwieramy wypełniony formularz.
- **Dodanie kontrahenta** (`create_contractor`): Dodanie kontrahenta jest edytowalne i mniej ryzykowne niż wystawienie faktury (dane zwykle z GUS), więc na maksymalnej automatyzacji czat zapisuje sam; na poziomie pośrednim pokazuje podsumowanie do potwierdzenia; przy pełnej kontroli otwiera formularz.
- **Dodanie konta bankowego** (`add_bank_account`): Dodanie konta bankowego to wprowadzanie danych finansowych, gdzie poprawność numeru konta jest krytyczna: aplikacja normalizuje IBAN (prefiks kraju z konfiguracji portalu) i sprawdza duplikaty w natywnym formularzu, więc zawsze otwieramy wypełniony formularz do sprawdzenia i zatwierdzenia przez użytkownika — niezależnie od poziomu. Dostępne wyłącznie dla organizacji z funkcją enableAddingBankAccounts.
- **Wysłanie faktury e-mailem** (`send_invoice`): Wysyłka maila jest odwracalna w skutkach (można wysłać ponownie), więc traktujemy ją jak akcję podstawową: czat wysyła sam poza poziomem pełnej kontroli, gdzie przenosi do faktury.
- **Wysłanie przypomnienia o płatności** (`send_invoice_reminder`): Przypomnienie to akcja podstawowa — jak wysłanie faktury.
- **Wysłanie duplikatu faktury** (`send_invoice_duplicate`): Duplikat to akcja podstawowa — jak wysłanie faktury.
- **Pobranie PDF faktury** (`download_income_pdf`): Pobranie PDF nie zmienia danych, więc jest akcją podstawową; przy pełnej kontroli po prostu otwieramy fakturę.
- **Zaksięgowanie faktury** (`mark_invoice_as_accounted`): Zmiana statusu na zaksięgowaną jest akcją kluczową, ale odwracalna (można cofnąć), więc na maksymalnej automatyzacji czat robi to sam, a na pośrednim prosi o potwierdzenie.
- **Oznaczenie faktury jako opłaconej** (`mark_invoice_as_paid`): Oznaczenie faktury jako opłaconej to rejestracja płatności (NIE mylić z zaksięgowaniem): wymaga kwoty, sposobu płatności, konta, daty oraz obsługi wpłat częściowych i przeliczeń walutowych, których czat nie może bezpiecznie policzyć sam. Dlatego zawsze otwieramy formularz oznaczenia jako opłaconej (in_app_redirect na każdym poziomie automatyzacji), gdzie użytkownik potwierdza dane i zapisuje — analogicznie do dodania konta bankowego.
- **Cofnięcie księgowania faktury** (`unaccount_invoice`): Analogicznie do zaksięgowania — akcja kluczowa, odwracalna.
- **Zgłoszenie miesiąca do zamknięcia** (`approve_month`): Zgłoszenie miesiąca do zamknięcia jest kluczowe; na maksymalnej automatyzacji otwieramy ekran zgłoszenia od razu, na pośrednim z potwierdzeniem, przy pełnej kontroli przechodzimy na ekran do ręcznego zgłoszenia.
- **Edycja faktury** (`edit_income`): Edycja faktury jak wystawianie faktur — ta sama logika trybów co create_invoice: na maks./pośrednim poziomie potwierdzenie (serwer pobiera bieżącą fakturę, nakłada zmiany i liczy podsumowanie, a po potwierdzeniu zapisuje przez PUT /invoices), przy pełnej kontroli otwarcie formularza edycji w aplikacji (intent EDIT_INCOME).
- **Edycja kontrahenta** (`edit_contractor`): Jak edycja faktury — zawsze formularz.
- **Oznaczenie zadania jako wykonane** (`complete_task`): Oznaczenie zadania jako wykonane jest odwracalne (użytkownik może przywrócić zadanie w aplikacji), więc na maksymalnej automatyzacji czat robi to sam, na pośrednim prosi o potwierdzenie, a przy pełnej kontroli otwiera zadanie, żeby użytkownik odhaczył je ręcznie.
- **Ustawienie filtrów listy** (`set_filters`): Czat przenosi użytkownika na listę przychodów/wydatków i tam nakłada filtry (przekierowanie), zamiast po cichu stosować je w tle — niezależnie od poziomu.
- **Zgłoszenie błędu / sugestii** (`submit_bug_report`): Zgłoszenie błędu/sugestii jest odwracalne i niskiego ryzyka, więc na wyższych poziomach automatyzacji czat wysyła je sam; przy pełnej kontroli otwieramy formularz zgłoszenia.
- **Zmiana języka aplikacji** (`change_language`): Zmiana języka interfejsu jest niskiego ryzyka i natychmiast odwracalna (użytkownik od razu widzi efekt i może cofnąć), więc na wyższych poziomach automatyzacji czat zmienia język sam; przy pełnej kontroli otwiera ekran wyboru języka z zaznaczonym językiem, żeby użytkownik zatwierdził sam.
- **Zmiana kodu PIN** (`change_pin`): PIN zabezpiecza dostęp do aplikacji, więc czat NIGDY nie zmienia go sam i nigdy nie przyjmuje ani nie przekazuje wartości PINu — zawsze tylko przekierowuje użytkownika na ekran zmiany PINu (in_app_redirect na każdym poziomie automatyzacji), gdzie samodzielnie wpisuje i zatwierdza nowy PIN.
- **Ustawienia faktur** (`show_invoice_settings`): Otwarcie ekranu ustawień faktur to z natury przekierowanie — czat nie zmienia ustawień sam, bo preferencja (np. domyślne liczenie netto/brutto) jest ustawieniem lokalnym urządzenia, które użytkownik wybiera i zapisuje na ekranie. Dlatego in_app_redirect na każdym poziomie automatyzacji.
- **Program poleceń** (`show_referral`): Otwarcie ekranu programu poleceń to przekierowanie — czat pokazuje użytkownikowi jego link / kod polecający, statystyki i zaproszenia, ale nie wysyła zaproszeń sam. Wysłanie zaproszenia wymaga treści wiadomości z walidacją długości, którą użytkownik komponuje w natywnym, wieloetapowym formularzu zaproszenia, więc zawsze in_app_redirect na każdym poziomie automatyzacji.
