<script setup lang="ts">
// The privacy policy text in Lithuanian, translated from PrivacyPolicyEn.vue; the two must say the same.
// Needs legal review before it is relied on. Section ids are the same as in English (the side rail links to them).
import { SUPPORT_EMAIL } from "~/utils/support"
</script>

<template>
    <article class="richtext rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <p>
            Ši politika taikoma mūsų internetinei parduotuvei, klientų paskyroms, užsakymams, pagalbos užklausoms, prekių atsiliepimams
            ir susijusioms paslaugoms.
        </p>

        <h2 id="controller">1. Kas mes esame</h2>
        <p>
            <strong>Medusa Commerce</strong>, įsikūrusi Vilniuje, Lietuvoje, yra per šią parduotuvę tvarkomų asmens duomenų valdytoja
            pagal Bendrąjį duomenų apsaugos reglamentą (BDAR) ir kitus taikomus duomenų apsaugos teisės aktus. Dėl šios politikos ar
            norėdami įgyvendinti savo teises, rašykite <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>.
        </p>

        <h2 id="data-we-collect">2. Kokius duomenis renkame</h2>
        <p>Tai, ką renkame, priklauso nuo to, kaip naudojatės parduotuve:</p>
        <ul>
            <li>
                <strong>Paskyros ir atsiskaitymo duomenys:</strong> vardas, pavardė, el. pašto adresas, telefono numeris, mokėtojo ir
                pristatymo adresai bei kiti duomenys, reikalingi paskyrai sukurti, užsakymui pateikti ar jam pristatyti.
            </li>
            <li>
                <strong>Užsakymų įrašai:</strong> įsigytos prekės, krepšelio turinys, sumos, pasirinktas pristatymas, pristatymo būsena,
                pinigų grąžinimai ir susijusi pagalbos istorija.
            </li>
            <li>
                <strong>Mokėjimo informacija:</strong> mokėjimus apdoroja mūsų mokėjimo paslaugų teikėjai. Mes nesaugome visų kortelės
                duomenų.
            </li>
            <li><strong>Paskyros duomenys:</strong> išsaugoti adresai, prisijungimo duomenys ir užsakymų istorija.</li>
            <li>
                <strong>Susirašinėjimas ir techniniai duomenys:</strong> tai, ką mums siunčiate per pagalbos užklausas, naujienlaiškio
                prenumeratą ar atsiliepimus, taip pat IP adresas, naršyklės ir įrenginio tipas, nukreipimo šaltinis, peržiūrėti
                puslapiai ir slapukų duomenys, reikalingi parduotuvės veikimui ir jos naudojimo vertinimui.
            </li>
        </ul>

        <h2 id="how-we-use-data">3. Kaip naudojame jūsų duomenis</h2>
        <ul>
            <li><strong>Parduotuvės veikimui:</strong> sesijos, jūsų krepšelis, regiono ir paskyros nustatymai.</li>
            <li><strong>Užsakymams vykdyti:</strong> pirkimų patvirtinimas, apmokėjimas, pristatymo organizavimas ir pranešimai apie užsakymą.</li>
            <li><strong>Klientų aptarnavimui:</strong> atsakymai į klausimus apie pristatymą, grąžinimus, paskyras ir prekes.</li>
            <li><strong>Parduotuvei tobulinti:</strong> svetainės naudojimo supratimas, siekiant pagerinti naršymą, paiešką ir atsiskaitymą.</li>
            <li><strong>Rinkodarai:</strong> naujienos siunčiamos tik tada, kai jų paprašėte, arba kai tai kitaip leidžia įstatymai.</li>
            <li><strong>Saugumui:</strong> sukčiavimo, šlamšto, piktnaudžiavimo ir kenkėjiškos veiklos nustatymas.</li>
            <li><strong>Teisinėms prievolėms vykdyti:</strong> įrašų saugojimas mokesčių, apskaitos, vartotojų teisių apsaugos ir ginčų sprendimo tikslais.</li>
        </ul>

        <h2 id="legal-bases">4. Duomenų tvarkymo teisiniai pagrindai</h2>
        <p>Kai taikomas BDAR, remiamės šiais teisiniais pagrindais:</p>
        <div class="overflow-x-auto">
            <table>
                <thead>
                    <tr>
                        <th scope="col">Tikslas</th>
                        <th scope="col">Teisinis pagrindas</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Paskyros, krepšeliai, užsakymai ir pristatymas</td>
                        <td>Sutarties vykdymas arba jūsų prašymu atliekami veiksmai prieš sudarant sutartį</td>
                    </tr>
                    <tr>
                        <td>Pagalbos užklausos ir aptarnavimas po pardavimo</td>
                        <td>Sutarties vykdymas ir mūsų teisėtas interesas padėti klientams</td>
                    </tr>
                    <tr>
                        <td>Finansiniai, mokestiniai ir atitikties įrašai</td>
                        <td>Teisinės prievolės vykdymas</td>
                    </tr>
                    <tr>
                        <td>Sukčiavimo, šlamšto ir piktnaudžiavimo prevencija</td>
                        <td>Mūsų teisėtas interesas apsaugoti verslą, klientus ir parduotuvę</td>
                    </tr>
                    <tr>
                        <td>Analitika ir nebūtinas vertinimas</td>
                        <td>Sutikimas, kai jis reikalingas</td>
                    </tr>
                    <tr>
                        <td>Naujienlaiškiai ir reklaminiai laiškai</td>
                        <td>Sutikimas arba, kai leidžia įstatymai, mūsų teisėtas interesas reklamuoti savo prekes</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <h2 id="cookies">5. Slapukai ir panašios technologijos</h2>
        <p>
            Būtinieji slapukai užtikrina parduotuvės veikimą. Analitiniai slapukai įrašomi tik po to, kai juos priimate slapukų
            juostoje.
        </p>
        <div class="overflow-x-auto">
            <table>
                <thead>
                    <tr>
                        <th scope="col">Kategorija</th>
                        <th scope="col">Paskirtis</th>
                        <th scope="col">Pavyzdžiai</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Būtinieji</td>
                        <td>Saugumas ir pagrindinės parduotuvės funkcijos</td>
                        <td>Krepšelis, prisijungimo sesija, regiono pasirinkimas, jūsų pasirinkta kalba, atsiskaitymo būsena, saugumo nustatymai</td>
                    </tr>
                    <tr>
                        <td>Analitiniai</td>
                        <td>Supratimas, kaip lankytojai naudojasi svetaine, tik gavus jūsų sutikimą</td>
                        <td>„Google Analytics“ („Google Ireland Ltd.“): slapukai <code>_ga</code> ir <code>_ga_*</code>, saugomi iki 2 metų</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <p>Savo pasirinkimą bet kada galite pakeisti svetainės poraštėje esančia nuoroda <strong>Slapukų nustatymai</strong>.</p>

        <h2 id="sharing">6. Kam perduodame duomenis</h2>
        <p>Asmens duomenų neparduodame. Juos perduodame tik tiek, kiek reikia verslui vykdyti:</p>
        <ul>
            <li>prekybos ir prieglobos paslaugų teikėjams, užtikrinantiems prekių, krepšelių, užsakymų ir paskyrų veikimą;</li>
            <li>mokėjimo paslaugų teikėjams, kurie autorizuoja ir apdoroja mokėjimus;</li>
            <li>pristatymo partneriams, kurie pristato užsakymus ir teikia sekimo informaciją;</li>
            <li>analitikos, rinkodaros ir el. pašto įrankiams, laikantis jūsų nustatymų ir įstatymų;</li>
            <li>saugumo ir patikros paslaugų teikėjams, įskaitant apsaugą nuo robotų viešose formose;</li>
            <li>institucijoms, patarėjams ar kitoms šalims, kai to reikalauja įstatymai arba siekiant apsaugoti mūsų ir klientų teises.</li>
        </ul>

        <h2 id="forms-reviews">7. Formos, atsiliepimai ir žinutės</h2>
        <p>
            Kai kreipiatės į klientų aptarnavimą, užsiprenumeruojate laiškus ar rašote prekės atsiliepimą, tai, ką atsiunčiate,
            naudojame atsakyti, moderuoti pateiktą turinį, tobulinti paslaugas ir saugoti reikiamus įrašus. Viešose formose gali būti
            naudojami patikros įrankiai, pavyzdžiui, Cloudflare Turnstile, šlamštui ir automatizuotam piktnaudžiavimui blokuoti; šie
            duomenys naudojami tik saugumo tikslais.
        </p>

        <h2 id="retention">8. Kiek laiko saugome duomenis</h2>
        <p>
            Asmens duomenis saugome tik tiek, kiek reikia tikslui, kuriam jie surinkti, įskaitant aptarnavimą, užsakymus, saugumą ir
            teisinių reikalavimų laikymąsi.
        </p>
        <div class="overflow-x-auto">
            <table>
                <thead>
                    <tr>
                        <th scope="col">Duomenys</th>
                        <th scope="col">Saugojimo laikotarpis</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Paskyros profilis</td>
                        <td>Kol paskyra aktyvi, vėliau – pagrįstą laikotarpį, kai to reikia aptarnavimui, sukčiavimo prevencijai ar teisiniams reikalavimams</td>
                    </tr>
                    <tr>
                        <td>Užsakymai ir operacijos</td>
                        <td>Tiek, kiek reikia užsakymui įvykdyti ir apskaitos, mokesčių, pinigų grąžinimo bei vartotojų teisių apsaugos prievolėms vykdyti</td>
                    </tr>
                    <tr>
                        <td>Pagalbos žinutės</td>
                        <td>Tiek, kiek reikia užklausai išnagrinėti ir pagrįstai aptarnavimo istorijai išsaugoti</td>
                    </tr>
                    <tr>
                        <td>Atsiliepimai</td>
                        <td>Kol atsiliepimas paskelbtas arba reikalingas moderavimui, ginčams ar piktnaudžiavimo prevencijai</td>
                    </tr>
                    <tr>
                        <td>Analitikos ir slapukų duomenys</td>
                        <td>Pagal analitikos paslaugų teikėjo nustatymus ir jūsų pasirinkimą dėl slapukų</td>
                    </tr>
                    <tr>
                        <td>Saugumo ir patikros žurnalai</td>
                        <td>Tik tiek, kiek reikia piktnaudžiavimui stebėti, incidentams tirti ir parduotuvei apsaugoti</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <h2 id="transfers">9. Tarptautinis duomenų perdavimas</h2>
        <p>
            Kai kurie paslaugų teikėjai gali tvarkyti duomenis už jūsų šalies ribų. Tokiu atveju taikome įstatymų reikalaujamas
            apsaugos priemones, pavyzdžiui, sutartines apsaugos priemones ar kitus pripažintus duomenų perdavimo mechanizmus.
        </p>

        <h2 id="security">10. Saugumas</h2>
        <p>
            Taikome pagrįstas technines ir organizacines priemones, kad apsaugotume asmens duomenis nuo neteisėtos prieigos,
            praradimo, netinkamo naudojimo ar atskleidimo. Jokia internetinė paslauga nėra visiškai saugi, todėl negalime garantuoti
            absoliutaus saugumo.
        </p>

        <h2 id="your-rights">11. Jūsų teisės</h2>
        <p>Priklausomai nuo jūsų gyvenamosios vietos ir taikomų įstatymų, galite paprašyti mūsų:</p>
        <ul>
            <li>suteikti prieigą prie jūsų asmens duomenų;</li>
            <li>ištaisyti netikslius duomenis;</li>
            <li>ištrinti jūsų duomenis;</li>
            <li>apriboti tam tikrą duomenų tvarkymą arba nesutikti su juo;</li>
            <li>pateikti jūsų duomenis perkeliamu formatu;</li>
            <li>nutraukti sutikimu grindžiamą duomenų tvarkymą, atšaukus sutikimą.</li>
        </ul>
        <p>Atsisakyti rinkodaros laiškų galite bet kada, paspaudę nuorodą laiške arba susisiekę su mumis.</p>

        <h2 id="complaints">12. Skundai</h2>
        <p>
            Jei manote, kad jūsų duomenis tvarkėme neteisėtai, pirmiausia susisiekite su mumis, kad galėtume pabandyti išspręsti
            problemą. Taip pat turite teisę pateikti skundą duomenų apsaugos priežiūros institucijai savo gyvenamojoje ar darbo vietoje
            arba ten, kur įvyko pažeidimas.
        </p>

        <h2 id="third-party-links">13. Trečiųjų šalių nuorodos</h2>
        <p>
            Mūsų svetainėje gali būti nuorodų į kitas svetaines ir paslaugas. Neatsakome už jų privatumo praktiką; prieš pateikdami
            joms asmens duomenis, susipažinkite su jų politika.
        </p>

        <h2 id="changes">14. Šios politikos pakeitimai</h2>
        <p>
            Šią politiką galime atnaujinti, kai keičiasi parduotuvė, mūsų paslaugos, įstatymai ar duomenų tvarkymo praktika. Galiojanti
            versija visada skelbiama šiame puslapyje kartu su įsigaliojimo data.
        </p>

        <h2 id="contact">15. Kontaktai</h2>
        <p>
            Dėl privatumo klausimų ar duomenų apsaugos prašymų rašykite <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>.
            Medusa Commerce, Vilnius, Lietuva.
        </p>
    </article>
</template>
