/*
 * PuhuTansin A1 · course content
 * Nine chapters that follow the topic and grammar order of a typical A1 Finnish
 * coursebook (greetings → nationality → weather → family → daily routine →
 * home → travel → food → work). All dialogues, word lists, explanations and
 * exercises are original.
 *
 * Exercise formats:
 *   ['Prompt with ___', 'answer|alternative']              typed answer
 *   ['Question', ['option a', 'option b', 'option c'], 0]   multiple choice (index of correct)
 */
window.COURSE = [
{
  id: 1, title: 'Hei ja tervetuloa!', en: 'Hello and welcome',
  topics: 'Greetings, introducing yourself, weekdays, numbers 0–10, the alphabet',
  dialogue: [
    ['Liisa', 'Hei! Minä olen Liisa. Kuka sinä olet?', 'Hi! I am Liisa. Who are you?'],
    ['Rina', 'Hei! Minä olen Rina.', 'Hi! I am Rina.'],
    ['Liisa', 'Hauska tutustua, Rina!', 'Nice to meet you, Rina!'],
    ['Rina', 'Kiitos, samoin.', 'Thank you, likewise.'],
    ['Liisa', 'Mitä kuuluu?', 'How are you?'],
    ['Rina', 'Hyvää, kiitos. Entä sinulle?', 'Fine, thanks. And you?'],
    ['Liisa', 'Kiitos, hyvää. Nähdään!', 'Fine, thanks. See you!']
  ],
  words: [
    ['hei', 'hello, hi'], ['moi', 'hi (casual)'], ['hyvää huomenta', 'good morning'],
    ['hyvää päivää', 'good day'], ['hyvää iltaa', 'good evening'], ['näkemiin', 'goodbye (polite)'],
    ['kiitos', 'thank you'], ['anteeksi', 'sorry, excuse me'], ['kyllä', 'yes'], ['ei', 'no'],
    ['hauska tutustua', 'nice to meet you'], ['Mitä kuuluu?', 'How are you?'],
    ['maanantai', 'Monday'], ['tiistai', 'Tuesday'], ['keskiviikko', 'Wednesday'], ['torstai', 'Thursday'],
    ['perjantai', 'Friday'], ['lauantai', 'Saturday'], ['sunnuntai', 'Sunday'],
    ['nolla', '0'], ['yksi', '1'], ['kaksi', '2'], ['kolme', '3'], ['neljä', '4'], ['viisi', '5'],
    ['kuusi', '6'], ['seitsemän', '7'], ['kahdeksan', '8'], ['yhdeksän', '9'], ['kymmenen', '10']
  ],
  grammar: [
    { h: 'The verb olla (to be)',
      p: 'Finnish verbs change their ending for each person. Olla is the most important verb. Because the ending already shows the person, you can often drop minä and sinä: Olen Rina = I am Rina.',
      table: [['minä olen', 'I am'], ['sinä olet', 'you are'], ['hän on', 'he / she is'],
              ['me olemme', 'we are'], ['te olette', 'you (plural, polite) are'], ['he ovat', 'they are']] },
    { h: 'Vowel harmony',
      p: 'Finnish has back vowels a, o, u and front vowels ä, ö, y (e and i are neutral). A word uses only one group, and endings follow the word: talo → talossa (in the house), but kylä → kylässä (in the village). Many endings therefore have two forms: -ssa / -ssä, -ko / -kö.' },
    { h: 'Saying the letters',
      p: 'Finnish is read exactly as it is written. Every letter is pronounced. A double letter is long: tuli (fire) vs tuuli (wind), kuka (who) vs kukka (flower). ä is like a in "cat", ö is like the vowel in "bird", y is like i with round lips. The stress is always on the first syllable.' }
  ],
  exercises: [
    ['Minä ___ Rina. (olla)', 'olen'],
    ['Hän ___ opettaja. (olla)', 'on'],
    ['Me ___ kotona. (olla)', 'olemme'],
    ['Te ___ Suomessa. (olla)', 'olette'],
    ['He ___ ystäviä. (olla)', 'ovat'],
    ['Which ending fits? kylä + "in"', ['kylässa', 'kylässä', 'kylassa'], 1],
    ['"Kiitos" means…', ['sorry', 'thank you', 'hello'], 1],
    ['Which number is "seitsemän"?', ['6', '7', '8'], 1],
    ['Friday is…', ['perjantai', 'torstai', 'lauantai'], 0]
  ],
  speak: ['Hei! Minä olen … (your name).', 'Hauska tutustua!', 'Kiitos, hyvää. Entä sinulle?']
},
{
  id: 2, title: 'Mistä sinä olet kotoisin?', en: 'Where are you from?',
  topics: 'Countries, nationalities, languages, asking questions',
  dialogue: [
    ['Liisa', 'Mistä sinä olet kotoisin?', 'Where are you from?'],
    ['Rina', 'Olen kotoisin Bangladeshista. Olen bangladeshilainen.', 'I am from Bangladesh. I am Bangladeshi.'],
    ['Liisa', 'Mitä kieltä sinä puhut?', 'What language do you speak?'],
    ['Rina', 'Puhun bengalia ja englantia. Puhun vähän suomea.', 'I speak Bengali and English. I speak a little Finnish.'],
    ['Liisa', 'Asutko sinä Suomessa?', 'Do you live in Finland?'],
    ['Rina', 'En vielä. Asun Dhakassa, mutta muutan pian Suomeen.', 'Not yet. I live in Dhaka, but I am moving to Finland soon.']
  ],
  words: [
    ['Suomi', 'Finland'], ['suomi', 'Finnish (language)'], ['suomalainen', 'Finnish person, Finnish'],
    ['Bangladesh', 'Bangladesh'], ['bangladeshilainen', 'Bangladeshi'], ['bengali', 'Bengali (language)'],
    ['englanti', 'English (language)'], ['kieli', 'language'], ['maa', 'country'],
    ['puhua', 'to speak'], ['asua', 'to live (somewhere)'], ['ymmärtää', 'to understand'],
    ['kuka', 'who'], ['mikä', 'what'], ['missä', 'where'], ['mistä', 'where from'],
    ['kotoisin', 'originally from'], ['vähän', 'a little'], ['vielä', 'still, yet'], ['pian', 'soon']
  ],
  grammar: [
    { h: 'Verb type 1: puhua',
      p: 'Verbs ending in two vowels (-ua, -yä, -oa, -ea, -ia, -aa, -ää) are type 1. Take away the last letter and add the personal ending.',
      table: [['minä puhun', 'I speak'], ['sinä puhut', 'you speak'], ['hän puhuu', 'he / she speaks'],
              ['me puhumme', 'we speak'], ['te puhutte', 'you speak'], ['he puhuvat', 'they speak']] },
    { h: 'Saying no',
      p: 'Finnish says "no" with a negative verb that changes for each person, plus the verb stem without ending: en puhu (I don\'t speak), et puhu, ei puhu, emme puhu, ette puhu, eivät puhu. A short answer is just the negative verb: Asutko Suomessa? En.' },
    { h: 'Yes / no questions with -ko / -kö',
      p: 'Add -ko or -kö (vowel harmony!) to the first word, usually the verb: Puhut suomea → Puhutko suomea? Asuu → Asuuko hän täällä? Answer by repeating the verb: Puhun. / En puhu.' },
    { h: 'Consonant change k-p-t (first look)',
      p: 'In many words kk, pp, tt become k, p, t (and k, p, t can change too) when the syllable closes. In type 1 verbs the minä, sinä, me, te forms are "weak": ottaa → otan, otat, ottaa, otamme, otatte, ottavat. ymmärtää → ymmärrän.' }
  ],
  exercises: [
    ['Minä ___ suomea. (puhua)', 'puhun'],
    ['He ___ Vantaalla. (asua)', 'asuvat'],
    ['Me emme ___ ruotsia. (puhua)', 'puhu'],
    ['___ sinä englantia? (puhua, question)', 'puhutko'],
    ['Minä ___ teetä. (ottaa)', 'otan'],
    ['Minä en ___. (ymmärtää)', 'ymmärrä'],
    ['"Where from?" is…', ['missä', 'mistä', 'mikä'], 1],
    ['Asutko sinä Suomessa? (No.)', ['Ei.', 'En.', 'Et.'], 1]
  ],
  speak: ['Olen kotoisin …', 'Puhun … ja vähän suomea.', 'Asun …, mutta muutan pian Suomeen.']
},
{
  id: 3, title: 'Millainen sää?', en: 'What is the weather like?',
  topics: 'Weather, seasons, months, times of day, possession (genitive), plural',
  dialogue: [
    ['Rina', 'Hei Liisa! Täällä Rina.', 'Hi Liisa! Rina here.'],
    ['Liisa', 'No hei! Millainen sää Dhakassa on?', 'Oh hi! What is the weather like in Dhaka?'],
    ['Rina', 'Täällä on tosi lämmin. Aurinko paistaa. Entä Suomessa?', 'It is really warm here. The sun is shining. And in Finland?'],
    ['Liisa', 'Täällä on kylmä ja sataa lunta. On joulukuu.', 'It is cold here and it is snowing. It is December.'],
    ['Rina', 'Dhakassa ei sada koskaan lunta!', 'It never snows in Dhaka!'],
    ['Liisa', 'Suomen talvi on pitkä, mutta kesä on ihana.', 'The Finnish winter is long, but the summer is lovely.']
  ],
  words: [
    ['sää', 'weather'], ['lämmin', 'warm'], ['kylmä', 'cold'], ['aurinko', 'sun'], ['paistaa', 'to shine'],
    ['sataa', 'to rain / to snow'], ['lumi', 'snow'], ['tuuli', 'wind'],
    ['talvi', 'winter'], ['kevät', 'spring'], ['kesä', 'summer'], ['syksy', 'autumn'],
    ['aamu', 'morning'], ['päivä', 'day'], ['ilta', 'evening'], ['yö', 'night'],
    ['tammikuu', 'January'], ['helmikuu', 'February'], ['maaliskuu', 'March'], ['huhtikuu', 'April'],
    ['toukokuu', 'May'], ['kesäkuu', 'June'], ['heinäkuu', 'July'], ['elokuu', 'August'],
    ['syyskuu', 'September'], ['lokakuu', 'October'], ['marraskuu', 'November'], ['joulukuu', 'December']
  ],
  grammar: [
    { h: 'Genitive -n: whose?',
      p: 'Add -n to show who owns something: Liisa → Liisan puhelin (Liisa\'s phone), Suomi → Suomen talvi (Finland\'s winter). Pronouns: minun, sinun, hänen, meidän, teidän, heidän. Some words change their stem: talvi → talven, kieli → kielen.' },
    { h: 'Plural -t',
      p: 'The basic plural adds -t: talo → talot, auto → autot, kirja → kirjat. The consonant change k-p-t happens here too: kauppa → kaupat, katu → kadut.' },
    { h: 'k-p-t in genitive',
      p: 'Because -n closes the last syllable, the weak form appears: kauppa → kaupan, pöytä → pöydän, kukka → kukan.' }
  ],
  exercises: [
    ['___ puhelin (Rina, whose?)', 'rinan'],
    ['___ talvi on pitkä. (Suomi)', 'suomen'],
    ['talo → plural', 'talot'],
    ['kauppa → genitive', 'kaupan'],
    ['Minä ___ hyvin. (nukkua)', 'nukun'],
    ['Minä en ___. (tietää)', 'tiedä'],
    ['"Sataa lunta" means…', ['It is raining', 'It is snowing', 'It is windy'], 1],
    ['The month after toukokuu is…', ['huhtikuu', 'kesäkuu', 'heinäkuu'], 1]
  ],
  speak: ['Tänään on … (kylmä / lämmin).', 'Lempivuodenaikani on …', 'Suomessa talvi on …']
},
{
  id: 4, title: 'Minä ja perhe', en: 'Me and my family',
  topics: 'Family, appearance, colours, "I have", the partitive',
  dialogue: [
    ['Rina', 'Katso, tässä on kuva. Tämä on äiti ja tämä on isä.', 'Look, here is a photo. This is mum and this is dad.'],
    ['Liisa', 'Onko sinulla sisaruksia?', 'Do you have brothers or sisters?'],
    ['Rina', 'On. Minulla on kaksi veljeä ja yksi sisko.', 'Yes. I have two brothers and one sister.'],
    ['Liisa', 'Kuka tämä on? Hänellä on pitkä musta tukka.', 'Who is this? She has long black hair.'],
    ['Rina', 'Hän on siskoni Nila.', 'She is my sister Nila.'],
    ['Liisa', 'Onko sinulla lapsia?', 'Do you have children?'],
    ['Rina', 'Ei vielä. Mutta minulla on mies. Hän asuu Suomessa.', 'Not yet. But I have a husband. He lives in Finland.']
  ],
  words: [
    ['perhe', 'family'], ['äiti', 'mother'], ['isä', 'father'], ['veli', 'brother'], ['sisko', 'sister'],
    ['mies', 'husband, man'], ['vaimo', 'wife'], ['lapsi', 'child'], ['poika', 'boy, son'], ['tyttö', 'girl, daughter'],
    ['tukka', 'hair'], ['silmät', 'eyes'], ['pitkä', 'tall, long'], ['lyhyt', 'short'],
    ['musta', 'black'], ['valkoinen', 'white'], ['punainen', 'red'], ['sininen', 'blue'],
    ['vihreä', 'green'], ['keltainen', 'yellow'], ['ruskea', 'brown']
  ],
  grammar: [
    { h: 'Minulla on: I have',
      p: 'Finnish has no verb "to have". Say "at me is": minulla on, sinulla on, hänellä on, meillä on, teillä on, heillä on. Minulla on auto = I have a car. Question: Onko sinulla autoa?' },
    { h: 'The partitive case',
      p: 'The partitive is the most common case. Use it after numbers 2 and up (kaksi veljeä), after "not have" (Minulla ei ole autoa), for "some" of something (kahvia), and after some verbs (rakastan sinua, odotan bussia).',
      table: [['-a / -ä', 'after one short vowel: talo → taloa, kahvi → kahvia, isä → isää'],
              ['-ta / -tä', 'after a long vowel or consonant: maa → maata, puhelin → puhelinta'],
              ['changes', 'some words change: veli → veljeä, lapsi → lasta, vesi → vettä']] }
  ],
  exercises: [
    ['Minulla on kaksi ___. (veli)', 'veljeä'],
    ['Minulla ei ole ___. (auto)', 'autoa'],
    ['Hänellä ___ sininen auto.', 'on'],
    ['Juon ___. (kahvi)', 'kahvia'],
    ['Odotan ___. (bussi)', 'bussia'],
    ['sinä + "have" → ___ on', 'sinulla'],
    ['kolme + lapsi →', ['kolme lapsi', 'kolme lasta', 'kolme lapset'], 1],
    ['"punainen" is…', ['red', 'blue', 'yellow'], 0]
  ],
  speak: ['Minulla on … (veli / sisko / lapsi).', 'Äitini asuu …', 'Minulla on musta tukka ja ruskeat silmät.']
},
{
  id: 5, title: 'Tavallinen päivä', en: 'An ordinary day',
  topics: 'Daily routine, telling the time, verb types 1–5, verb + verb',
  dialogue: [
    ['Liisa', 'Mihin aikaan sinä heräät?', 'What time do you wake up?'],
    ['Rina', 'Herään kello seitsemän. Sitten syön aamupalaa ja juon teetä.', 'I wake up at seven. Then I eat breakfast and drink tea.'],
    ['Liisa', 'Mitä teet päivällä?', 'What do you do during the day?'],
    ['Rina', 'Opiskelen suomea kaksi tuntia. Iltapäivällä käyn kaupassa.', 'I study Finnish for two hours. In the afternoon I go to the shop.'],
    ['Liisa', 'Mihin aikaan menet nukkumaan?', 'What time do you go to bed?'],
    ['Rina', 'Yleensä kello yksitoista.', 'Usually at eleven.']
  ],
  words: [
    ['herätä', 'to wake up'], ['syödä', 'to eat'], ['juoda', 'to drink'], ['tehdä', 'to do, to make'],
    ['opiskella', 'to study'], ['mennä', 'to go'], ['tulla', 'to come'], ['nukkua', 'to sleep'],
    ['käydä', 'to visit, to go (and come back)'], ['haluta', 'to want'], ['tarvita', 'to need'],
    ['aamupala', 'breakfast'], ['lounas', 'lunch'], ['päivällinen', 'dinner'],
    ['kello', 'clock; o\'clock'], ['tunti', 'hour'], ['puoli', 'half'], ['yleensä', 'usually'], ['sitten', 'then']
  ],
  grammar: [
    { h: 'The five verb types',
      p: 'Look at the end of the dictionary form to find the type, then make the stem.',
      table: [['1  puhua', 'drop last letter → puhu-n'], ['2  syödä', 'drop -da/-dä → syö-n'],
              ['3  tulla, mennä, opiskella', 'drop -a/-ä, add -e → tule-n, mene-n, opiskele-n'],
              ['4  herätä, haluta', 'drop -ta/-tä, add -a/-ä → herää-n, halua-n'],
              ['5  tarvita', 'drop -a, add -se → tarvitse-n']] },
    { h: 'Verb + verb',
      p: 'The second verb stays in the dictionary form: Haluan nukkua. Osaan puhua suomea. Menen nukkumaan is a fixed phrase for "I go to bed".' },
    { h: 'Telling the time',
      p: 'Kello on kolme = it is three. Puoli neljä = half past three (literally "half four"). Kello viisi = at five.' }
  ],
  exercises: [
    ['Minä ___ riisiä. (syödä)', 'syön'],
    ['Hän ___ kotiin. (tulla)', 'tulee'],
    ['Me ___ suomea. (opiskella)', 'opiskelemme'],
    ['Minä ___ kahvia. (haluta)', 'haluan'],
    ['Sinä ___ apua. (tarvita)', 'tarvitset'],
    ['He ___ kauppaan. (mennä)', 'menevät'],
    ['"puoli kuusi" is…', ['6:30', '5:30', '6:00'], 1],
    ['Haluan ___. (nukkua)', 'nukkua']
  ],
  speak: ['Herään kello …', 'Aamulla syön … ja juon …', 'Illalla menen nukkumaan kello …']
},
{
  id: 6, title: 'Uusi koti', en: 'A new home',
  topics: 'Home and furniture, location cases, "there is", giving instructions',
  dialogue: [
    ['Liisa', 'Tervetuloa! Tässä on eteinen. Ota kengät pois, ole hyvä.', 'Welcome! Here is the hall. Take your shoes off, please.'],
    ['Rina', 'Kiitos. Tämä on kiva asunto!', 'Thank you. This is a nice flat!'],
    ['Liisa', 'Olohuoneessa on sohva ja televisio. Keittiössä on iso jääkaappi.', 'In the living room there is a sofa and a TV. In the kitchen there is a big fridge.'],
    ['Rina', 'Missä kylpyhuone on?', 'Where is the bathroom?'],
    ['Liisa', 'Se on tuolla, makuuhuoneen vieressä. Talossa on myös sauna.', 'It is over there, next to the bedroom. The building also has a sauna.'],
    ['Rina', 'Ihanaa! Mennään saunaan lauantaina.', 'Lovely! Let\'s go to the sauna on Saturday.']
  ],
  words: [
    ['asunto', 'flat, apartment'], ['koti', 'home'], ['huone', 'room'], ['keittiö', 'kitchen'],
    ['olohuone', 'living room'], ['makuuhuone', 'bedroom'], ['kylpyhuone', 'bathroom'], ['eteinen', 'hall'],
    ['sohva', 'sofa'], ['pöytä', 'table'], ['tuoli', 'chair'], ['sänky', 'bed'], ['jääkaappi', 'fridge'],
    ['ikkuna', 'window'], ['ovi', 'door'], ['iso', 'big'], ['pieni', 'small'],
    ['tämä', 'this'], ['tuo', 'that'], ['se', 'it']
  ],
  grammar: [
    { h: 'Location cases',
      p: 'Finnish uses endings instead of words like "in", "from" and "to".',
      table: [['-ssa / -ssä', 'in: talossa, keittiössä'], ['-sta / -stä', 'out of: talosta, keittiöstä'],
              ['-Vn, -hVn, -seen', 'into: taloon, keittiöön, huoneeseen, maahan'],
              ['-lla / -llä', 'on, at: pöydällä, asemalla'], ['-lta / -ltä', 'off, from: pöydältä'],
              ['-lle', 'onto, to: pöydälle, asemalle']] },
    { h: 'There is: Huoneessa on…',
      p: 'To say what is somewhere, start with the place: Huoneessa on sänky (there is a bed in the room). Keittiössä on kaksi tuolia.' },
    { h: 'Giving instructions (sinä)',
      p: 'Take the minä form and drop the -n: tulen → Tule! otan → Ota! istun → Istu! Negative: Älä + the same form: Älä tule!' }
  ],
  exercises: [
    ['keittiö + "in" →', 'keittiössä'],
    ['talo + "into" →', 'taloon'],
    ['kauppa + "out of" →', 'kaupasta'],
    ['pöytä + "on" →', 'pöydällä'],
    ['Helsinki + "into" →', 'helsinkiin'],
    ['Command: istua →', 'istu'],
    ['Command: tulla →', 'tule'],
    ['"Don\'t go!" (mennä)', 'älä mene'],
    ['"Huoneessa on sänky" means…', ['The room is a bed', 'There is a bed in the room', 'The bed is in a house'], 1]
  ],
  speak: ['Kodissani on … huonetta.', 'Keittiössä on …', 'Olohuoneessa on …']
},
{
  id: 7, title: 'Matkalla', en: 'On the way',
  topics: 'City and transport, travelling, past tense of olla, tulla, mennä',
  dialogue: [
    ['Liisa', 'Miten matka meni?', 'How was the trip?'],
    ['Rina', 'Hyvin, kiitos. Lento oli pitkä. Tulin Helsinkiin eilen.', 'Well, thanks. The flight was long. I came to Helsinki yesterday.'],
    ['Liisa', 'Menitkö keskustaan junalla?', 'Did you go to the centre by train?'],
    ['Rina', 'En. Menin bussilla, koska juna oli myöhässä.', 'No. I went by bus because the train was late.'],
    ['Liisa', 'Oliko sinulla paljon matkatavaraa?', 'Did you have a lot of luggage?'],
    ['Rina', 'Oli! Minulla oli kaksi isoa laukkua.', 'Yes! I had two big bags.']
  ],
  words: [
    ['kaupunki', 'city, town'], ['keskusta', 'city centre'], ['asema', 'station'], ['juna', 'train'],
    ['bussi', 'bus'], ['raitiovaunu', 'tram'], ['metro', 'metro'], ['lentokone', 'aeroplane'],
    ['lento', 'flight'], ['lentokenttä', 'airport'], ['lippu', 'ticket'], ['matka', 'trip'],
    ['laukku', 'bag'], ['eilen', 'yesterday'], ['myöhässä', 'late'], ['täällä', 'here'],
    ['tuolla', 'over there'], ['siellä', 'there']
  ],
  grammar: [
    { h: 'Past tense of olla, tulla, mennä',
      p: 'The past tense marker is -i-. Learn these three first.',
      table: [['minä', 'olin · tulin · menin'], ['sinä', 'olit · tulit · menit'], ['hän', 'oli · tuli · meni'],
              ['me', 'olimme · tulimme · menimme'], ['te', 'olitte · tulitte · menitte'], ['he', 'olivat · tulivat · menivät']] },
    { h: 'I had: Minulla oli',
      p: 'Minulla on → Minulla oli (I had). Question: Oliko sinulla…? Answer: Oli. / Ei ollut.' },
    { h: 'By bus, by train: -lla',
      p: 'Use the "on" ending for transport: bussilla, junalla, metrolla, autolla, lentokoneella.' },
    { h: 'Words ending in -e, -nen, -i',
      p: 'Words in -e add an extra e: huone → huoneessa. Words in -nen change to -se-: suomalainen → suomalaisen. Old Finnish words in -i often change to -e-: kieli → kielen, but new words keep i: bussi → bussissa.' }
  ],
  exercises: [
    ['Minä ___ kotona eilen. (olla)', 'olin'],
    ['He ___ Suomeen. (tulla, past)', 'tulivat'],
    ['Me ___ keskustaan. (mennä, past)', 'menimme'],
    ['Minulla ___ koira. (past)', 'oli'],
    ['juna + "by" →', 'junalla'],
    ['huone + "in" →', 'huoneessa'],
    ['"täällä" means…', ['there', 'here', 'over there'], 1],
    ['suomalainen → genitive', 'suomalaisen']
  ],
  speak: ['Eilen olin …', 'Menin … bussilla / junalla.', 'Minulla oli …']
},
{
  id: 8, title: 'Onnea uuteen kotiin!', en: 'Congratulations on your new home!',
  topics: 'Food and drink, celebrations, dates, ordinal numbers, words like "next to"',
  dialogue: [
    ['Liisa', 'Onnea uuteen kotiin! Tässä on kukkia.', 'Congratulations on your new home! Here are some flowers.'],
    ['Rina', 'Kiitos, ihania! Ota kahvia ja kakkua.', 'Thanks, lovely! Have some coffee and cake.'],
    ['Liisa', 'Kakku on tosi hyvää. Teitkö sen itse?', 'The cake is really good. Did you make it yourself?'],
    ['Rina', 'Tein. Siinä on mansikoita ja kermaa.', 'I did. It has strawberries and cream in it.'],
    ['Liisa', 'Milloin sinulla on syntymäpäivä?', 'When is your birthday?'],
    ['Rina', 'Viides maaliskuuta.', 'The fifth of March.']
  ],
  words: [
    ['ruoka', 'food'], ['leipä', 'bread'], ['maito', 'milk'], ['vesi', 'water'], ['kahvi', 'coffee'],
    ['tee', 'tea'], ['kakku', 'cake'], ['juusto', 'cheese'], ['riisi', 'rice'], ['kana', 'chicken'],
    ['kala', 'fish'], ['omena', 'apple'], ['juhla', 'party, celebration'], ['syntymäpäivä', 'birthday'],
    ['Onnea!', 'Congratulations! Good luck!'], ['Hyvää ruokahalua!', 'Enjoy your meal!'],
    ['Kiitos ruoasta.', 'Thank you for the food.'], ['ensimmäinen', 'first'], ['toinen', 'second'], ['kolmas', 'third']
  ],
  grammar: [
    { h: 'Food and drink in the partitive',
      p: 'Things you cannot count (water, coffee, rice) take the partitive when you mean "some": Juon vettä. Ostan leipää. Also when you describe them: Kahvi on hyvää. Countable things in plural partitive: mansikoita, omenoita.' },
    { h: 'Ordinal numbers and dates',
      p: 'ensimmäinen (1st), toinen (2nd), kolmas (3rd), neljäs, viides, kuudes, seitsemäs, kahdeksas, yhdeksäs, kymmenes (10th). Dates: viides maaliskuuta = 5 March (the month is in the partitive). Written 5.3.' },
    { h: 'Next to, under, behind',
      p: 'These words come after a noun in the genitive: talon vieressä (next to the house), pöydän alla (under the table), pöydän päällä (on top of the table), kaupan edessä (in front of the shop), talon takana (behind the house).' }
  ],
  exercises: [
    ['Juon ___. (vesi)', ['vesi', 'vettä', 'veden'], 1],
    ['Ostan ___. (maito)', 'maitoa'],
    ['3rd →', 'kolmas'],
    ['"talon takana" means…', ['in front of the house', 'behind the house', 'next to the house'], 1],
    ['under the table → ___ alla', 'pöydän'],
    ['Leipä on ___. (hyvä)', 'hyvää'],
    ['"5.3." is said…', ['viisi maaliskuu', 'viides maaliskuuta', 'viides kolmas'], 1]
  ],
  speak: ['Syntymäpäiväni on …', 'Aamulla juon …', 'Lempiruokani on …']
},
{
  id: 9, title: 'Ensimmäinen työpäivä', en: 'The first day at work',
  topics: 'Work and professions, the object, "to whom / from whom", pronoun forms',
  dialogue: [
    ['Liisa', 'Mitä sinä teet työksesi?', 'What do you do for work?'],
    ['Rina', 'Olen sairaanhoitaja. Suomessa haluan ensin oppia kielen.', 'I am a nurse. In Finland I want to learn the language first.'],
    ['Liisa', 'Hyvä idea! Kenelle sinä soitat?', 'Good idea! Who are you calling?'],
    ['Rina', 'Soitan miehelle. Hän on töissä.', 'I am calling my husband. He is at work.'],
    ['Liisa', 'Mitä hän tekee?', 'What does he do?'],
    ['Rina', 'Hän on kokki. Hän tekee ruokaa ravintolassa.', 'He is a cook. He makes food in a restaurant.']
  ],
  words: [
    ['työ', 'work, job'], ['työpaikka', 'workplace, job'], ['ammatti', 'profession'],
    ['sairaanhoitaja', 'nurse'], ['lääkäri', 'doctor'], ['opettaja', 'teacher'], ['kokki', 'cook'],
    ['siivooja', 'cleaner'], ['kuljettaja', 'driver'], ['myyjä', 'shop assistant'], ['insinööri', 'engineer'],
    ['kollega', 'colleague'], ['palkka', 'salary'], ['kenelle', 'to whom'], ['keneltä', 'from whom'],
    ['kysyä', 'to ask'], ['vastata', 'to answer'], ['tavata', 'to meet'], ['oppia', 'to learn']
  ],
  grammar: [
    { h: 'The object',
      p: 'A whole, finished object takes -n: Ostan auton (I buy a car). Use the partitive when the sentence is negative (En osta autoa), when the action is ongoing (Luen kirjaa = I am reading a book), or for "some" of something (Ostan leipää).' },
    { h: 'To whom, from whom: -lle, -lta',
      p: 'People take the "to" and "from" endings: Annan kirjan Liisalle (to Liisa). Saan viestin Liisalta (from Liisa). Pronouns: minulle, sinulle, hänelle, meille, teille, heille · minulta, sinulta, häneltä…' },
    { h: 'Words ending in -us, -ys, -os, -es',
      p: 'The -s becomes -kse- in other forms: rakennus → rakennuksen (building), kysymys → kysymyksen (question), vastaus → vastauksen (answer).' },
    { h: 'k-p-t in verb types 3 and 4',
      p: 'Here it works the other way round: the dictionary form is weak and the present tense is strong. tavata → tapaan, ajatella → ajattelen, kuunnella → kuuntelen.' }
  ],
  exercises: [
    ['Soitan ___. (Liisa, to)', 'liisalle'],
    ['Ostan ___. (auto, whole object)', 'auton'],
    ['En osta ___. (auto)', 'autoa'],
    ['kysymys → genitive', 'kysymyksen'],
    ['Minä ___ ystävän. (tavata)', 'tapaan'],
    ['Minä ___ musiikkia. (kuunnella)', 'kuuntelen'],
    ['Annan lahjan ___. (hän, to)', 'hänelle'],
    ['"sairaanhoitaja" is…', ['doctor', 'nurse', 'teacher'], 1]
  ],
  speak: ['Olen … (ammatti).', 'Suomessa haluan …', 'Soitan … joka päivä.']
}];
