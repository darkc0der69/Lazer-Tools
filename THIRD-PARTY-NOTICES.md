# Third-party notices — siddur text chunks

Retrieved 2026-12-15 via the Sefaria API v3 texts endpoint
(`https://www.sefaria.org/api/v3/texts/<Ref>?version=hebrew&version=english&return_format=text_only`),
which strips HTML/footnotes. Only versions Sefaria itself labels **CC-BY** or
**Public Domain** were used. Versions labelled CC-BY-NC, CC-BY-SA or "unknown"
that also exist on Sefaria for these refs were **not** used. No GPL / CC-BY-SA /
CC-BY-NC / unlicensed text is included. Transliteration was not sourced from a
licence-clean version, so `translit` is `null` throughout — none was invented.

## Versions used

| Code | Language | versionTitle (as stated by Sefaria) | Licence | versionSource |
|---|---|---|---|---|
| H1 | Hebrew | The Metsudah siddur, 1981 | CC-BY | https://www.nli.org.il/he/books/NNL_ALEPH002211687 |
| E1 | English | Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 | CC-BY | https://www.nli.org.il/he/books/NNL_ALEPH002211687 |
| H2 | Hebrew | Daat Siddur Ashkenaz | Public Domain | http://www.daat.ac.il/daat/sidurim/tohen3.htm |

Attribution (CC-BY): Hebrew text from *The Metsudah siddur, 1981* and English
translation based on the Metsudah linear siddur by Avrohom Davis, 1981, both
via Sefaria (sefaria.org), licensed CC-BY. `al-hamichyah` and `borei-nefashot`
Hebrew is from *Daat Siddur Ashkenaz* via Sefaria, Public Domain; Sefaria has
no English version for those two refs, so `en:null` there.

Hebrew is vocalised (nikud present in source). Source quirks are preserved
verbatim (e.g. Metsudah English "Adonoy", "totafos"; Daat Borei Nefashot reads
"בָּרוּךְ חֵי חַי הָעוֹלָמִים" with the doubled word as in the source — flag for
proofreading before relying on it lemaaseh).

## Changes from source (all sections)

- Wording not altered. Paragraph arrays follow Sefaria's segment order/count,
  Hebrew and English kept parallel.
- Rubric / instruction / commentary / halacha segments that Sefaria separates
  into their own segments were omitted (e.g. Barchu and Shema rubrics, Amidah
  halacha notes, Birkat HaMazon intro psalms and forgetfulness laws, bedtime
  Shema instruction segments, Lekha Dodi English intro paragraph trimmed to the
  refrain sentence).
- Seasonal/conditional insertions are retained as their own paragraphs where
  the source segments them (Aseret Yemei Teshuvah insertions, Morid HaTal /
  Mashiv HaRuach, Yaaleh VeYavo / Al HaNissim material where present, Retzei in
  Birkat HaMazon, Modim DeRabanan). The Amidah Refuah section retains the
  source's `(פלוני/פלונית)` name placeholders — these are in the source text,
  not unfinished placeholders.
- `birkat-hamazon` is the core only: Zimun lines, the four brachot, Al
  HaNissim opening, Retzei, and the main HaRachaman set. Omitted: Psalm 137/126
  introductions, Chanukah/Purim Al HaNissim bodies, Yaaleh VeYavo body,
  host/guest and seasonal HaRachaman variants, closing verses, forgetfulness
  blessings.
- `shema-al-hamitah` is the core only: Ribono Shel Olam, HaMapil, Shema (3
  paragraphs), Hashkivenu (without chatima, as in source), HaMalach HaGoel,
  Beshem Hashem, Adon Olam. Omitted: Yoshev Beseter (Psalm 91), Psalm 3,
  Baruch Hashem Bayom, Yiru Eineinu, verses and Psalm 128 segments.
- Maariv Shema itself is not duplicated; reuse `shema-shacharit`. Mincha has
  no separate sections; it reuses `ashrei` + the weekday Amidah sections.
  The Amidah sections are the Shacharit form; the Maariv peace-blessing
  variant (Shalom Rav vs Sim Shalom) was not separately verified/sourced.
- Not included at all: Pesukei Dezimra psalms beyond Baruch SheAmar/Ashrei,
  Korbanot, Torah reading, Kedushah and repetition texts, Birkat Kohanim,
  Musaf, full Shabbat/Yom Tov services, Alenu, Kaddish. This is not a
  complete siddur. Verify lemaaseh against a printed siddur.
- Transcription was manual, segment by segment, from the API text; a
  spot-check against Sefaria/print is recommended before release.

## Per-section manifest (`tools-siddur-ashkenaz.js`, 42 sections)

All sections: Hebrew H1 + English E1 (both CC-BY), except the two marked H2.
Sefaria ref = `Siddur Ashkenaz, ` + path below; view at
`https://www.sefaria.org/<Ref_With_Underscores>`.

| Section id | Service | Sefaria ref path | Versions |
|---|---|---|---|
| modeh-ani | shacharit | Weekday, Shacharit, Preparatory Prayers, Modeh Ani | H1/E1 CC-BY |
| asher-yatzar | shacharit | Weekday, Shacharit, Preparatory Prayers, Asher Yatzar | H1/E1 CC-BY |
| elokai-neshama | shacharit | Weekday, Shacharit, Preparatory Prayers, Elokai Neshama | H1/E1 CC-BY |
| birkot-hatorah | shacharit | Weekday, Shacharit, Preparatory Prayers, Torah Blessings | H1/E1 CC-BY |
| birchot-hashachar | shacharit | Weekday, Shacharit, Preparatory Prayers, Morning Blessings | H1/E1 CC-BY |
| baruch-sheamar | shacharit | Weekday, Shacharit, Pesukei Dezimra, Barukh She'amar | H1/E1 CC-BY |
| ashrei | shacharit | Weekday, Shacharit, Pesukei Dezimra, Ashrei | H1/E1 CC-BY |
| barchu-shacharit | shacharit | Weekday, Shacharit, Blessings of the Shema, Barchu | H1/E1 CC-BY |
| yotzer-or | shacharit | Weekday, Shacharit, Blessings of the Shema, First Blessing before Shema | H1/E1 CC-BY |
| ahavah-rabbah | shacharit | Weekday, Shacharit, Blessings of the Shema, Second Blessing before Shema | H1/E1 CC-BY |
| shema-shacharit | shacharit | Weekday, Shacharit, Blessings of the Shema, Shema | H1/E1 CC-BY |
| emet-veyatziv | shacharit | Weekday, Shacharit, Blessings of the Shema, Blessing after Shema | H1/E1 CC-BY |
| amidah-01-avot | shacharit | Weekday, Shacharit, Amidah, Patriarchs | H1/E1 CC-BY |
| amidah-02-gevurot | shacharit | Weekday, Shacharit, Amidah, Divine Might | H1/E1 CC-BY |
| amidah-03-kedushat-hashem | shacharit | Weekday, Shacharit, Amidah, Holiness of God | H1/E1 CC-BY |
| amidah-04-daas | shacharit | Weekday, Shacharit, Amidah, Knowledge | H1/E1 CC-BY |
| amidah-05-teshuvah | shacharit | Weekday, Shacharit, Amidah, Repentance | H1/E1 CC-BY |
| amidah-06-selichah | shacharit | Weekday, Shacharit, Amidah, Forgiveness | H1/E1 CC-BY |
| amidah-07-geulah | shacharit | Weekday, Shacharit, Amidah, Redemption | H1/E1 CC-BY |
| amidah-08-refuah | shacharit | Weekday, Shacharit, Amidah, Healing | H1/E1 CC-BY |
| amidah-09-birkat-hashanim | shacharit | Weekday, Shacharit, Amidah, Prosperity | H1/E1 CC-BY |
| amidah-10-kibbutz-galuyot | shacharit | Weekday, Shacharit, Amidah, Gathering the Exiles | H1/E1 CC-BY |
| amidah-11-mishpat | shacharit | Weekday, Shacharit, Amidah, Justice | H1/E1 CC-BY |
| amidah-12-birkat-haminim | shacharit | Weekday, Shacharit, Amidah, Against Enemies | H1/E1 CC-BY |
| amidah-13-al-hatzaddikim | shacharit | Weekday, Shacharit, Amidah, The Righteous | H1/E1 CC-BY |
| amidah-14-boneh-yerushalayim | shacharit | Weekday, Shacharit, Amidah, Rebuilding Jerusalem | H1/E1 CC-BY |
| amidah-15-matzmiach-keren | shacharit | Weekday, Shacharit, Amidah, Kingdom of David | H1/E1 CC-BY |
| amidah-16-shomea-tefillah | shacharit | Weekday, Shacharit, Amidah, Response to Prayer | H1/E1 CC-BY |
| amidah-17-avodah | shacharit | Weekday, Shacharit, Amidah, Temple Service | H1/E1 CC-BY |
| amidah-18-modim | shacharit | Weekday, Shacharit, Amidah, Thanksgiving | H1/E1 CC-BY |
| amidah-19-sim-shalom | shacharit | Weekday, Shacharit, Amidah, Peace | H1/E1 CC-BY |
| elokai-netzor | shacharit | Weekday, Shacharit, Amidah, Concluding Passage | H1/E1 CC-BY |
| tachanun-nefilat-apayim | shacharit | Weekday, Shacharit, Post Amidah, Tachanun, Nefilat Apayim | H1/E1 CC-BY |
| maariv-aravim | maariv | Weekday, Maariv, Blessings of the Shema, First Blessing before Shema | H1/E1 CC-BY |
| ahavat-olam | maariv | Weekday, Maariv, Blessings of the Shema, Second Blessing before Shema | H1/E1 CC-BY |
| emet-veemunah | maariv | Weekday, Maariv, Blessings of the Shema, First Blessing after Shema | H1/E1 CC-BY |
| hashkivenu | maariv | Weekday, Maariv, Blessings of the Shema, Second Blessing after Shema | H1/E1 CC-BY |
| birkat-hamazon | bentcher | Berachot, Birkat HaMazon | H1/E1 CC-BY |
| al-hamichyah | bentcher | Berachot, Birkat Hanehenin, Eating, Brachot Achronot, Al Hamichyah | H2 Public Domain, en:null |
| borei-nefashot | bentcher | Berachot, Birkat Hanehenin, Eating, Brachot Achronot, Borei Nefashot | H2 Public Domain, en:null |
| shema-al-hamitah | bedtime | Weekday, Maariv, Keri'at Shema al Hamita | H1/E1 CC-BY |
| lekha-dodi | shabbat | Shabbat, Kabbalat Shabbat, Lekha Dodi | H1/E1 CC-BY |

## Prayer texts by nusach (v1.57.0) — Hebrew first, verified editions only

Rule applied: prayer/bracha text is copied only from an established siddur
edition whose per-version licence on Sefaria (API v3 `license` field,
checked leaf by leaf on 2026-12-15) is CC-BY, CC0 or Public Domain.
English is the named edition's translation, shown secondary under the
Hebrew. No machine translation, no home-made translation, no invented
transliteration. Rubric/instruction segments were omitted where
unvocalised or separable; wording otherwise unaltered. Retrieved via
Sefaria API v3 texts endpoint, `return_format=text_only`, explicit
version selection where a leaf has several versions.

**Rejected:** Torat Emet 357 — its Hebrew version licence on Sefaria is
**CC-BY-NC** (not Public Domain), so no Torat Emet text is copied
anywhere. Nusach Sefard food brachot, mezuzah/challah and Kaddish
remain labelled gaps in the UI; candle lighting, Kiddush, Havdalah,
Chanukah/Purim brachot and Tefillat HaDerech were filled in v1.64.0
from the Linear Metsudah editions below (CC-BY), not from Torat Emet. Also rejected:
Kaddish English transliteration (licence "unknown"), Miqra according to
the Masorah (CC-BY-SA), JPS Tanakh editions (CC-BY-NC).

### Ashkenaz additions (v1.57.0)

Hebrew: Metsudah siddur 1981 (CC-BY) and Daat Siddur Ashkenaz (Public
Domain); English: Davis translation (CC-BY), Sefaria Community
Translation (CC0), Singer 1915 (Public Domain) — per section below.
Kaddish sections are Hebrew only (no licence-clean English).

| Section id | Sefaria ref | Source edition | Licence |
|---|---|---|---|
| bracha-netilat-yadayim | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-hamotzi | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-mezonot | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-hagafen | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-haetz | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-haadamah | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-shehakol | Siddur Ashkenaz, Berachot, Birkat Hanehenin, Eating, Barachot Rishonot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-mezuzah | Siddur Ashkenaz, Berachot, Birkhot Hamitzvot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| bracha-challah | Siddur Ashkenaz, Berachot, Birkhot Hamitzvot | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| tefillat-haderech | Siddur Ashkenaz, Berachot, Tefillat HaDerech | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| kiddush-shabbat-evening | Siddur Ashkenaz, Shabbat, Shabbat Evening, Kiddush | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| havdalah | Siddur Ashkenaz, Shabbat, Havdalah | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| chanukah-brachot | Siddur Ashkenaz, Festivals, Chanukah, Service for Lighting Chanukah Candles, Blessings on Chanukah Candles | Daat Siddur Ashkenaz (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | Public Domain / CC0 |
| hanerot-hallalu | Siddur Ashkenaz, Festivals, Chanukah, Service for Lighting Chanukah Candles, Hanerot Hallalu | Daat Siddur Ashkenaz (Hebrew) via Sefaria; The Standard Prayer Book, tr. by Simeon Singer, [1915] (English) via Sefaria | Public Domain |
| kaddish-half | Siddur Ashkenaz, Kaddish, Half Kaddish | Daat Siddur Ashkenaz (Hebrew) via Sefaria | Public Domain |
| kaddish-mourners | Siddur Ashkenaz, Kaddish, Mourner's Kaddish | Daat Siddur Ashkenaz (Hebrew) via Sefaria | Public Domain |
| kaddish-shalem | Siddur Ashkenaz, Kaddish, Kaddish Shalem | Daat Siddur Ashkenaz (Hebrew) via Sefaria | Public Domain |
| kaddish-derabbanan | Siddur Ashkenaz, Kaddish, Kaddish d'Rabbanan | Daat Siddur Ashkenaz (Hebrew) via Sefaria | Public Domain |
| bracha-tallit | Siddur Ashkenaz, Weekday, Shacharit, Preparatory Prayers, Tallit | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| bracha-tefillin | Siddur Ashkenaz, Weekday, Shacharit, Preparatory Prayers, Tefillin | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| sefirat-haomer | Siddur Ashkenaz, Weekday, Maariv, Sefirat HaOmer | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |

### Nusach Sefard (`tools-siddur-sefard.js`)

Hebrew: The Metsudah siddur, 1981 via Sefaria, CC-BY. English:
Translation based on the Metsudah linear siddur, by Avrohom Davis,
1981 via Sefaria, CC-BY.

| Section id | Sefaria ref | Source edition | Licence |
|---|---|---|---|
| modeh-ani | Siddur Sefard, Upon Arising, Modeh Ani | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| bracha-tallit | Siddur Sefard, Upon Arising, Tallit | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| bracha-tefillin | Siddur Sefard, Upon Arising, Tefilin | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| birchot-hashachar | Siddur Sefard, Weekday Shacharit, Morning Blessings | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| birkot-hatorah | Siddur Sefard, Weekday Shacharit, Blessings on Torah | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| shema-full | Siddur Sefard, Weekday Shacharit, The Shema | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| amidah-full | Siddur Sefard, Weekday Shacharit, Amidah | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| tachanun-full | Siddur Sefard, Weekday Shacharit, Tachanun | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| ashrei-full | Siddur Sefard, Weekday Shacharit, Ashrei | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| aleinu | Siddur Sefard, Weekday Shacharit, Aleinu | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| maariv-shema-full | Siddur Sefard, Weekday Maariv, The Shema | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| amidah-maariv-full | Siddur Sefard, Weekday Maariv, Amidah | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| shema-al-hamitah | Siddur Sefard, Bedtime Shema | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| birkat-hamazon | Siddur Sefard, Birchat HaMazon, Birchat HaMazon | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| sefirat-haomer | Siddur Sefard, Weekday Maariv, Sefirat HaOmer | The Metsudah siddur, 1981 (Hebrew) via Sefaria; Translation based on the Metsudah linear siddur, by Avrohom Davis, 1981 (English) via Sefaria | CC-BY |
| bracha-candle-shabbat | Shabbat Siddur Sefard Linear, Candle Lighting, Candle Lighting for Shabbos | The Metsudah Siddur, Metsudah Publications, 1981 - HE / - EN via Sefaria | CC-BY |
| lekha-dodi | Shabbat Siddur Sefard Linear, Kabbalas Shabbos, Lecha Dodi | The Metsudah Siddur, Metsudah Publications, 1981 - HE / - EN via Sefaria | CC-BY |
| kiddush-shabbat-evening | Shabbat Siddur Sefard Linear, Order of Shabbos in the Home, Kiddush for Shabbos Eve | The Metsudah Siddur, Metsudah Publications, 1981 - HE / - EN via Sefaria | CC-BY |
| havdalah | Shabbat Siddur Sefard Linear, Havdalah | The Metsudah Siddur, Metsudah Publications, 1981 - HE / - EN via Sefaria | CC-BY |
| kiddush-levanah | Shabbat Siddur Sefard Linear, Kiddush Levanah | The Metsudah Siddur, Metsudah Publications, 1981 - HE / - EN via Sefaria | CC-BY |
| chanukah-brachot / hanerot-hallalu / maoz-tzur | Weekday Siddur Sefard Linear, Chanukah Service | The Metsudah siddur: a new linear siddur with English translation by Avrohom Davis, 1981 (+ [en]) via Sefaria | CC-BY |
| tefillat-haderech | Weekday Siddur Sefard Linear, The Travelers' Prayer | The Metsudah siddur: a new linear siddur with English translation by Avrohom Davis, 1981 (+ [en]) via Sefaria | CC-BY |
| purim-megillah-brachot | Weekday Siddur Sefard Linear, Purim Service | The Metsudah siddur: a new linear siddur with English translation by Avrohom Davis, 1981 (+ [en]) via Sefaria | CC-BY |
| hallel | Weekday Siddur Sefard Linear, Hallel | The Metsudah siddur: a new linear siddur with English translation by Avrohom Davis, 1981 (+ [en]) via Sefaria | CC-BY |

Linear editions print one phrase per segment; segments were joined into
paragraphs and commentary/rubric segments omitted (wording otherwise
unaltered). Leaf-verified 2026-12-15 via Sefaria API v3: every Hebrew and
English version above states licence CC-BY. Two OCR errors in the Havdalah
leaf were corrected editorially and are flagged here: בָּרוּר אַתָּה →
בָּרוּךְ אַתָּה, and a corrupted segment restored to בֵּין יוֹם הַשְּׁבִיעִי.

### Edot HaMizrach (`tools-siddur-edot-hamizrach.js`)

Hebrew: Shaliehsaboo Edition via Sefaria, CC0. English: Sefaria
Community Translation via Sefaria, CC0.

| Section id | Sefaria ref | Source edition | Licence |
|---|---|---|---|
| modeh-ani | Siddur Edot HaMizrach, Preparatory Prayers, Modeh Ani | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| birchot-hashachar | Siddur Edot HaMizrach, Preparatory Prayers, Morning Blessings | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| birkot-hatorah | Siddur Edot HaMizrach, Preparatory Prayers, Torah Blessings | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-tefillin | Siddur Edot HaMizrach, Weekday Shacharit, Order of Tefillin | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| shema-full | Siddur Edot HaMizrach, Weekday Shacharit, The Shema | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| amidah-full | Siddur Edot HaMizrach, Weekday Shacharit, Amida | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| ashrei-full | Siddur Edot HaMizrach, Weekday Shacharit, Ashrei | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| aleinu | Siddur Edot HaMizrach, Weekday Shacharit, Alenu | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| maariv-shema-full | Siddur Edot HaMizrach, Weekday Arvit, The Shema | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| amidah-maariv-full | Siddur Edot HaMizrach, Weekday Arvit, Amidah | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| shema-al-hamitah | Siddur Edot HaMizrach, Bedtime Shema | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-candle-shabbat | Siddur Edot HaMizrach, Shabbat Candle Lighting | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| kiddush-shabbat-evening | Siddur Edot HaMizrach, Shabbat Evening, Kiddush | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| kiddush-shabbat-day | Siddur Edot HaMizrach, Daytime Meal, Kiddush | Shaliehsaboo Edition (Hebrew) via Sefaria | CC0 |
| havdalah | Siddur Edot HaMizrach, Havdalah, Havdala | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| birkat-hamazon | Siddur Edot HaMizrach, Post Meal Blessing | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| al-hamichyah | Siddur Edot HaMizrach, Al Hamihya | Shaliehsaboo Edition (Hebrew) via Sefaria | CC0 |
| chanukah-brachot | Siddur Edot HaMizrach, Hanukkah, Menorah Lighting | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| purim-megillah-brachot | Siddur Edot HaMizrach, Purim, Megillah Reading | Shaliehsaboo Edition (Hebrew) via Sefaria | CC0 |
| bracha-mezuzah | Siddur Edot HaMizrach, Assorted Blessings and Prayers, Mezuza | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-challah | Siddur Edot HaMizrach, Assorted Blessings and Prayers, Separating Hallah | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| tefillat-haderech | Siddur Edot HaMizrach, Assorted Blessings and Prayers, Traveler's Prayer | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-mezonot | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-hagafen | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-haetz | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-haadamah | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-shehakol | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| borei-nefashot | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| bracha-shehecheyanu | Siddur Edot HaMizrach, Blessings on Enjoyments | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |
| sefirat-haomer | Siddur Edot HaMizrach, Counting of the Omer | Shaliehsaboo Edition (Hebrew) via Sefaria; Sefaria Community Translation (English) via Sefaria | CC0 |

### Sefirat HaOmer bracha and counts

Bracha and all 49 daily counts per nusach are transcribed from the
Sefirat HaOmer leaves above (Ashkenaz/Nusach Sefard: Metsudah 1981,
CC-BY; Edot HaMizrach: Shaliehsaboo, CC0) and embedded in each chunk
(`OMER`) and in `tools-jewish.js` (`OMER_TEXTS`). Ashkenaz counts end
ba'omer; Nusach Sefard counts end la'omer after the weeks; Edot
HaMizrach counts state days la'omer first, then weeks. The English
meaning line in the Omer tools is a plain summary, labelled secondary,
not presented as a siddur translation; the bracha English is the named
edition's translation.

### Tehillim selected chapters (`tools-tehillim.js`)

Chapters 1, 13, 20, 23, 27, 67, 91, 121, 130, 145. Hebrew: Tanach
with Nikkud via Sefaria, Public Domain. English: The Holy Scriptures:
A New Translation (JPS 1917) via Sefaria, Public Domain. Explicit
version selection; CC-BY-SA/CC-BY-NC Tanakh versions not used.

| Section id | Sefaria ref | Source edition | Licence |
|---|---|---|---|
| tehillim-1 | Psalms 1 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-13 | Psalms 13 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-20 | Psalms 20 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-23 | Psalms 23 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-27 | Psalms 27 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-67 | Psalms 67 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-91 | Psalms 91 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-121 | Psalms 121 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-130 | Psalms 130 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |
| tehillim-145 | Psalms 145 | Tanach with Nikkud (Hebrew) via Sefaria; The Holy Scriptures: A New Translation, JPS 1917 (English) via Sefaria | Public Domain |

## BIP39 English wordlist (tool 191, v1.25.0)

The 2,048-word English wordlist embedded in `tools-cat-m.js` is the
official BIP39 wordlist from the bitcoin/bips repository
(`bip-0039/english.txt`, retrieved 2026-12-15; file SHA-256
2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda).
BIP39 ("Mnemonic code for generating deterministic keys", Palatinus,
Rusnak, Voisine & Bowe, 2013) states: "This BIP falls under the MIT
License", and the BIP header declares License: MIT. The wordlist is
used verbatim and in order (order is part of the standard) under that
MIT licence, with this attribution. All surrounding code (entropy,
checksum, validation, UI) is original clean-room work for this site.


## LAZER Games

All 100 games are original clean-room implementations written for this site (code, canvas/DOM art, generated sounds, word/trivia/riddle datasets). No third-party game code, sprites, music or question banks were copied, so no attribution is required. Classic game names appear only as descriptive search synonyms (e.g. Pac-Man-style, Chrome Dino-style).
