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
| **Wysłanie faktury e-mailem**<br>`send_invoice` | basic | self_execute | self_execute | in_app_redirect |
| **Wysłanie przypomnienia o płatności**<br>`send_invoice_reminder` | basic | self_execute | self_execute | in_app_redirect |
| **Wysłanie duplikatu faktury**<br>`send_invoice_duplicate` | basic | self_execute | self_execute | in_app_redirect |
| **Pobranie PDF faktury**<br>`download_income_pdf` | basic | self_execute | self_execute | in_app_redirect |
| **Zaksięgowanie faktury**<br>`mark_invoice_as_accounted` | key | self_execute | confirm | in_app_redirect |
| **Cofnięcie księgowania faktury**<br>`unaccount_invoice` | key | self_execute | confirm | in_app_redirect |
| **Zgłoszenie miesiąca do zamknięcia**<br>`approve_month` | key | self_execute | confirm | in_app_redirect |
| **Edycja faktury**<br>`edit_income` | key | in_app_redirect | in_app_redirect | in_app_redirect |
| **Edycja kontrahenta**<br>`edit_contractor` | basic | in_app_redirect | in_app_redirect | in_app_redirect |
| **Ustawienie filtrów listy**<br>`set_filters` | basic | self_execute | self_execute | self_execute |
| **Zgłoszenie błędu / sugestii**<br>`submit_bug_report` | basic | in_app_redirect | in_app_redirect | in_app_redirect |

## Uzasadnienie doboru trybów

- **Wystawienie faktury** (`create_invoice`): Faktura dostaje numer z sekwencji i trafia do ksiąg — nieodwracalna, więc nawet na maksymalnej automatyzacji wymaga potwierdzenia w bottom sheecie. Przy pełnej kontroli zawsze otwieramy wypełniony formularz.
- **Dodanie kontrahenta** (`create_contractor`): Dodanie kontrahenta jest edytowalne i mniej ryzykowne niż wystawienie faktury (dane zwykle z GUS), więc na maksymalnej automatyzacji czat zapisuje sam; na poziomie pośrednim pokazuje podsumowanie do potwierdzenia; przy pełnej kontroli otwiera formularz.
- **Wysłanie faktury e-mailem** (`send_invoice`): Wysyłka maila jest odwracalna w skutkach (można wysłać ponownie), więc traktujemy ją jak akcję podstawową: czat wysyła sam poza poziomem pełnej kontroli, gdzie przenosi do faktury.
- **Wysłanie przypomnienia o płatności** (`send_invoice_reminder`): Przypomnienie to akcja podstawowa — jak wysłanie faktury.
- **Wysłanie duplikatu faktury** (`send_invoice_duplicate`): Duplikat to akcja podstawowa — jak wysłanie faktury.
- **Pobranie PDF faktury** (`download_income_pdf`): Pobranie PDF nie zmienia danych, więc jest akcją podstawową; przy pełnej kontroli po prostu otwieramy fakturę.
- **Zaksięgowanie faktury** (`mark_invoice_as_accounted`): Zmiana statusu na zaksięgowaną jest akcją kluczową, ale odwracalna (można cofnąć), więc na maksymalnej automatyzacji czat robi to sam, a na pośrednim prosi o potwierdzenie.
- **Cofnięcie księgowania faktury** (`unaccount_invoice`): Analogicznie do zaksięgowania — akcja kluczowa, odwracalna.
- **Zgłoszenie miesiąca do zamknięcia** (`approve_month`): Zgłoszenie miesiąca do zamknięcia jest kluczowe; na maksymalnej automatyzacji otwieramy ekran zgłoszenia od razu, na pośrednim z potwierdzeniem, przy pełnej kontroli przechodzimy na ekran do ręcznego zgłoszenia.
- **Edycja faktury** (`edit_income`): Edycja z natury wymaga interakcji użytkownika w formularzu, więc zawsze otwiera wypełniony formularz niezależnie od poziomu.
- **Edycja kontrahenta** (`edit_contractor`): Jak edycja faktury — zawsze formularz.
- **Ustawienie filtrów listy** (`set_filters`): Filtry to wyłącznie zmiana widoku listy (nic nie zapisujemy w danych), więc zawsze stosujemy je od razu — niezależnie od poziomu.
- **Zgłoszenie błędu / sugestii** (`submit_bug_report`): Zgłoszenie wymaga treści od użytkownika, więc zawsze otwieramy formularz zgłoszenia.
