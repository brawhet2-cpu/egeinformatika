import { LessonDialogueConfig } from '../types';

/**
 * Bespoke mascot dialogue hooks, student prompts, and 9 diverse interactive activity types
 * (predict, bugfix, order, match, fill_blanks, trace, true_false, classify, spot_diff)
 * with unique non-template lesson flows across all 21 lessons.
 */
export const LESSON_CONFIGS: Record<string, LessonDialogueConfig> = {
  'l-1-1': {
    openingHook: 'Привет! Готов написать свои первые строчки на Python?',
    studentPrompts: [
      'Что именно можно передать в print()?',
      'Покажи пример вывода на коде!',
      'Понятно: текст в кавычках, числа без них!',
    ],
    mascotReactionOnRun: 'Супер! Команда print() вывела и текст, и результат вычисления.',
    blockDialogues: [
      {
        studentPrompts: [
          'Что именно можно передать в print()?',
          'Покажи пример вывода на коде!',
          'Понятно: текст в кавычках, числа без них!',
        ],
        mascotReactionOnRun: 'Супер! Команда print() вывела и текст, и результат вычисления.',
      },
      {
        studentPrompts: [
          'Как именно Python хранит данные в переменных?',
          'Покажи на примере с переменными!',
          'Ага, с переменными и обновлением всё ясно!',
        ],
        mascotReactionOnRun: 'Отлично! Python сразу подставил значения из переменных прямо в print().',
      },
    ],
    formatLabel: 'Классификация + Предскажи + Заполни пропуски',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'classify',
        id: 'act-1-1-cls',
        title: 'Разложи значения по типам данных',
        prompt: 'Определи, где целое число (int), где дробное (float), а где строка (str).',
        buckets: [
          { id: 'int', label: 'int', hint: 'Целые числа' },
          { id: 'float', label: 'float', hint: 'С точкой' },
          { id: 'str', label: 'str', hint: 'В кавычках' },
        ],
        items: [
          { id: 'i1', label: '42', bucketId: 'int' },
          { id: 'i2', label: '"2026"', bucketId: 'str' },
          { id: 'i3', label: '3.14', bucketId: 'float' },
          { id: 'i4', label: '"Python"', bucketId: 'str' },
          { id: 'i5', label: '0', bucketId: 'int' },
          { id: 'i6', label: '5.0', bucketId: 'float' },
        ],
        explanation: 'Всё в кавычках — всегда строка str (даже "2026"), а любое число с точкой (даже 5.0) — это float.',
      },
      {
        kind: 'predict',
        id: 'act-1-1-pred',
        title: 'Сыграем в интерпретатор',
        prompt: 'Прочитай код сверху вниз и напиши, что именно окажется на экране.',
        code: 'score = 50\nscore = score + 25\nprint(score)',
        expectedOutput: '75',
        hint: 'Сначала в score лежит 50, потом значение обновляется на 50 + 25.',
        explanation: 'Переменную можно перезаписывать: сначала 50, затем 50 + 25 = 75.',
      },
      {
        kind: 'fill_blanks',
        id: 'act-1-1-fill',
        title: 'Заполни пропуски в расчёте баллов',
        prompt: 'Вставь нужные элементы, чтобы сложить два числа и напечатать сумму.',
        template: 'a = 15\nb = 27\ntotal {{0}} a {{1}} b\n{{2}}(total)',
        answers: ['=', '+', 'print'],
        distractors: ['==', '*', 'input'],
        hint: 'Для записи в переменную нужно одиночное =, для сложения +, для вывода — print.',
        explanation: 'total = a + b сохраняет сумму 42, а print(total) выводит её в консоль.',
      },
    ],
  },

  'l-1-2': {
    openingHook: 'В ЕГЭ постоянно нужно делить нацело и находить остаток — разберём секретные операторы!',
    studentPrompts: [
      'Чем // отличается от обычного /?',
      'Покажи на числах!',
      'Теперь понятно, зачем нужен %!',
    ],
    mascotReactionOnRun: 'Видишь? // отбрасывает дробную часть, а % забирает ровно остаток.',
    blockDialogues: [
      {
        studentPrompts: [
          'Чем // отличается от обычного /?',
          'Покажи //, % и ** на числах!',
          'Теперь понятно, зачем нужны // и %!',
        ],
        mascotReactionOnRun: 'Видишь? // отбрасывает дробную часть, а % забирает ровно остаток.',
      },
      {
        studentPrompts: [
          'Почему input() нужно оборачивать в int()?',
          'Покажи пример ввода и перевода в число!',
          'Запомнил: для чисел всегда int(input())!',
        ],
        mascotReactionOnRun: 'Точно! После int() с данными можно выполнять любые арифметические расчёты.',
      },
    ],
    formatLabel: 'Соедини пары + Блиц + Охота на баг',
    flow: ['theory:0', 'activity:0', 'activity:1', 'theory:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'match',
        id: 'act-1-2-match',
        title: 'Соедини оператор и результат',
        prompt: 'Подбери к каждому арифметическому выражению Python его точный ответ.',
        pairs: [
          { left: '17 // 5', right: '3 (целая часть)' },
          { left: '17 % 5', right: '2 (остаток)' },
          { left: '2 ** 4', right: '16 (степень)' },
          { left: '10 / 2', right: '5.0 (дробное)' },
        ],
        explanation: 'Обычное деление / всегда даёт float (5.0), // — целую часть, % — остаток, ** — степень.',
      },
      {
        kind: 'true_false',
        id: 'act-1-2-tf',
        title: 'Блиц: арифметические ловушки',
        prompt: 'Проверь свою интуицию: отметь, какие утверждения верны, а где спрятана ловушка.',
        statements: [
          {
            text: 'Выражение 8 / 2 в Python возвращает дробное число 4.0 (float).',
            isTrue: true,
            reason: 'Да! Обычный слэш / в Python 3 всегда даёт float, даже если делится без остатка.',
          },
          {
            text: 'Результат 23 % 10 равен 2.',
            isTrue: false,
            reason: 'Ложь: 23 % 10 даёт последнюю цифру (остаток 3), а 2 — это 23 // 10.',
          },
          {
            text: 'Запись x ** 0.5 вычисляет квадратный корень из числа x.',
            isTrue: true,
            reason: 'Верно! Возведение в степень 0.5 — самый быстрый способ взять корень в задачах ЕГЭ.',
          },
        ],
        explanation: 'Операторы /, //, % и ** встречаются почти в каждом втором задании ЕГЭ по информатике.',
      },
      {
        kind: 'bugfix',
        id: 'act-1-2-bug',
        title: 'Найди ошибку при чтении числа',
        prompt: 'Ученик хотел умножить введённое число на 2, но вместо 14 программа напечатала 77. Найди сломанную строку!',
        lines: [
          'n = input()',
          'ans = n * 2',
          'print(ans)',
        ],
        bugLineIndex: 0,
        fixOptions: [
          'n = int(input())',
          'n = str(input())',
          'ans = n + 2',
        ],
        correctFixIndex: 0,
        explanation: 'input() всегда возвращает строку! Без int() строка "7" * 2 превращается в "77".',
      },
    ],
  },

  'l-1-3': {
    openingHook: 'Давай научимся говорить с компьютером на языке «Да» и «Нет» — True и False!',
    studentPrompts: [
      'Какие операторы сравнения есть в Python?',
      'Покажи сравнения на примере кода!',
      'Отлично, запомнил разницу = и ==!',
    ],
    mascotReactionOnRun: 'Отлично! В Python True и False всегда пишутся с заглавной буквы.',
    blockDialogues: [
      {
        studentPrompts: [
          'Какие операторы сравнения есть в Python?',
          'Покажи сравнения на примере кода!',
          'Отлично, запомнил разницу = и ==!',
        ],
        mascotReactionOnRun: 'Отлично! В Python True и False всегда пишутся с заглавной буквы.',
      },
      {
        studentPrompts: [
          'Как объединять условия через and, or и not?',
          'Покажи пример сложного условия!',
          'Понятно: скобки и and/or делают условия точными!',
        ],
        mascotReactionOnRun: 'Смотри, как легко Python проверил сразу несколько условий в одной строке!',
      },
    ],
    formatLabel: 'Разминка-блиц + Сортировка True/False + Охота на баг',
    flow: ['activity:0', 'theory:0', 'activity:1', 'theory:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'true_false',
        id: 'act-1-3-tf',
        title: 'Быстрая разминка перед темой',
        prompt: 'Угадай, как Python оценивает логические правила (не страшно ошибиться — сейчас разберём!).',
        statements: [
          {
            text: 'Для проверки равенства двух чисел используется двойное равно ==.',
            isTrue: true,
            reason: 'Точно: = присваивает значение, а == сравнивает.',
          },
          {
            text: 'Выражение (5 > 10) or (4 == 4) вернёт True.',
            isTrue: true,
            reason: 'Верно: для or достаточно, чтобы хотя бы одна часть была истинной.',
          },
          {
            text: 'В Python логические значения можно писать с маленькой буквы: true и false.',
            isTrue: false,
            reason: 'Ложь: Python чувствителен к регистру — только True и False с заглавной буквы.',
          },
        ],
        explanation: 'Теперь ты готов закрепить сравнения и логические связки на практике!',
      },
      {
        kind: 'classify',
        id: 'act-1-3-cls',
        title: 'Раздели выражения на True и False',
        prompt: 'Посчитай каждое условие при x = 12 и отправь в нужную колонку.',
        buckets: [
          { id: 't', label: 'True', hint: 'Истина' },
          { id: 'f', label: 'False', hint: 'Ложь' },
        ],
        items: [
          { id: 'c1', label: '12 % 2 == 0', bucketId: 't' },
          { id: 'c2', label: '12 > 15', bucketId: 'f' },
          { id: 'c3', label: '12 != 10', bucketId: 't' },
          { id: 'c4', label: '12 % 5 == 0', bucketId: 'f' },
          { id: 'c5', label: 'not (12 < 0)', bucketId: 't' },
        ],
        explanation: '12 делится на 2 без остатка, не равно 10 и не меньше 0; но 12 не больше 15 и даёт остаток 2 при делении на 5.',
      },
      {
        kind: 'bugfix',
        id: 'act-1-3-bug',
        title: 'Классическая ловушка сравнения',
        prompt: 'Программа должна проверить, чётное ли число x, и вывести True или False. Найди синтаксическую ошибку.',
        lines: [
          'x = 14',
          'is_even = (x % 2 = 0)',
          'print(is_even)',
        ],
        bugLineIndex: 1,
        fixOptions: [
          'is_even = (x % 2 == 0)',
          'is_even = (x // 2 = 0)',
          'x == 14',
        ],
        correctFixIndex: 0,
        explanation: 'Одиночное = присваивает значение, а для проверки равенства всегда нужно двойное ==.',
      },
    ],
  },

  'l-2-1': {
    openingHook: 'Пора научить программу принимать решения! В этом помогут if, elif и else.',
    studentPrompts: [
      'Зачем нужен elif, если есть if?',
      'Покажи на примере с ветвлением!',
      'С отступами и двоеточием всё ясно!',
    ],
    mascotReactionOnRun: 'Видишь, как сработала только одна ветка, а остальные пропустились?',
    formatLabel: 'Собери ветвление + Битва решений A/B + Мини-тест',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'quiz:1', 'challenge'],
    activities: [
      {
        kind: 'order',
        id: 'act-2-1-ord',
        title: 'Собери проверку знака числа',
        prompt: 'Поставь строки так, чтобы программа верно определяла положительное, отрицательное число или ноль.',
        correctLines: [
          'x = int(input())',
          'if x > 0:',
          '    print("plus")',
          'elif x < 0:',
          '    print("minus")',
          'else:',
          '    print("zero")',
        ],
        explanation: 'Сначала читаем x, затем проверяем if, альтернативу elif, и завершаем запасной веткой else.',
      },
      {
        kind: 'spot_diff',
        id: 'act-2-1-diff',
        title: 'Битва решений: два if или elif?',
        prompt: 'Нужно вывести ТОЛЬКО одну оценку за балл score = 92: "5" (от 85), "4" (от 70) или "3". Какой код работает без лишнего вывода?',
        optionA: {
          label: 'Два отдельных if',
          code: 'score = 92\nif score >= 85:\n    print("5")\nif score >= 70:\n    print("4")\nelse:\n    print("3")',
        },
        optionB: {
          label: 'Цепочка if / elif / else',
          code: 'score = 92\nif score >= 85:\n    print("5")\nelif score >= 70:\n    print("4")\nelse:\n    print("3")',
        },
        correctSide: 'B',
        hint: 'Проверь, выполнится ли второе условие score >= 70 при score = 92, если написать if вместо elif.',
        explanation: 'В варианте A сработают ОБА условия (92 >= 85 и 92 >= 70) и выведутся и "5", и "4". В варианте B elif пропускается после первого срабатывания.',
      },
    ],
  },

  'l-2-2': {
    openingHook: 'Устал повторять одно и то же? Цикл for и range() сделают тысячи шагов за миллисекунду!',
    studentPrompts: [
      'Почему range(1, 5) не включает 5?',
      'Покажи пример с range() и шагом!',
      'Понял! Правая граница не входит!',
    ],
    mascotReactionOnRun: 'Заметь: range(start, stop) всегда останавливается на stop - 1.',
    blockDialogues: [
      {
        studentPrompts: [
          'Почему range(1, 5) не включает 5?',
          'Покажи пример с range() и шагом!',
          'Понял! Правая граница в range() не входит!',
        ],
        mascotReactionOnRun: 'Заметь: range(start, stop) всегда останавливается на stop - 1.',
      },
      {
        studentPrompts: [
          'Куда ставить счётчик и сумматор: до цикла или внутри?',
          'Покажи, как копить сумму и количество в цикле!',
          'Запомнил: обнуляем до цикла, печатаем после!',
        ],
        mascotReactionOnRun: 'Класс! На каждом шаге цикла счётчик и сумматор аккуратно обновлялись.',
      },
    ],
    formatLabel: 'Трассировка цикла + Заполни пропуски + Соедини пары',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'trace',
        id: 'act-2-2-trace',
        title: 'Трассировка цикла for шаг за шагом',
        prompt: 'Проследи, как на каждом шаге накапливается сумма s, и заполни три пропущенных значения в таблице.',
        code: 's = 0\nfor i in range(2, 9, 2):\n    s += i\nprint(s)',
        columns: ['i', 's после шага'],
        rows: [
          { step: 'До цикла', cells: [{ value: '—' }, { value: '0' }] },
          { step: 'Шаг 1', cells: [{ value: '2' }, { value: '2' }] },
          { step: 'Шаг 2', cells: [{ value: '4' }, { value: '6', editable: true }] },
          { step: 'Шаг 3', cells: [{ value: '6' }, { value: '12', editable: true }] },
          { step: 'Шаг 4', cells: [{ value: '8' }, { value: '20', editable: true }] },
        ],
        hint: 'На каждом шаге прибавляй текущее i к предыдущему s: 2+4=6, 6+6=12, 12+8=20.',
        explanation: 'range(2, 9, 2) проходит по 2, 4, 6, 8 — сумма по шагам растёт 0 → 2 → 6 → 12 → 20.',
      },
      {
        kind: 'fill_blanks',
        id: 'act-2-2-fill',
        title: 'Собери подсчёт кратных 3',
        prompt: 'Заполни пропуски так, чтобы посчитать количество чисел от 1 до 15, кратных 3.',
        template: 'cnt = 0\nfor x in {{0}}(1, 16):\n    if x {{1}} 3 == 0:\n        cnt {{2}} 1\nprint(cnt)',
        answers: ['range', '%', '+='],
        distractors: ['while', '//', '='],
        hint: 'Для перебора нужен range(1, 16), для проверки кратности — %, а для увеличения счётчика — +=.',
        explanation: 'range(1, 16) включает 15, x % 3 == 0 отбирает 3, 6, 9, 12, 15, и cnt += 1 даёт ответ 5.',
      },
      {
        kind: 'match',
        id: 'act-2-2-match',
        title: 'Что выдаст каждый range?',
        prompt: 'Соедини вызов range() со списком чисел, который он порождает.',
        pairs: [
          { left: 'range(4)', right: '0, 1, 2, 3' },
          { left: 'range(1, 5)', right: '1, 2, 3, 4' },
          { left: 'range(2, 8, 2)', right: '2, 4, 6' },
          { left: 'range(5, 2, -1)', right: '5, 4, 3' },
        ],
        explanation: 'Третий аргумент задаёт шаг — он может быть и отрицательным для обратного отсчёта.',
      },
    ],
  },

  'l-2-3': {
    openingHook: 'А что, если мы заранее не знаем число повторений? Тут на сцену выходит цикл while!',
    studentPrompts: [
      'Как while разбирает число по цифрам?',
      'Покажи алгоритм с % 10 и // 10!',
      'Главное — не забыть менять переменную внутри while!',
    ],
    mascotReactionOnRun: 'Каждая итерация откусывает последнюю цифру, пока число не станет равно 0.',
    blockDialogues: [
      {
        studentPrompts: [
          'Как while разбирает число по цифрам?',
          'Покажи алгоритм с % 10 и // 10!',
          'Главное — не забыть менять переменную внутри while!',
        ],
        mascotReactionOnRun: 'Каждая итерация откусывает последнюю цифру, пока число не станет равно 0.',
      },
      {
        studentPrompts: [
          'Как работает досрочный выход break?',
          'Покажи пример, где break останавливает цикл!',
          'Понятно: нашли первый нужный ответ — сразу break!',
        ],
        mascotReactionOnRun: 'Видишь? Как только сработал break, цикл мгновенно остановился на первом ответе!',
      },
    ],
    formatLabel: 'Трассировка цифр + Охота на баг + Собери цикл',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'trace',
        id: 'act-2-3-trace',
        title: 'Разбор числа 472 по цифрам',
        prompt: 'Заполни таблицу работы цикла while, чтобы увидеть, как откусывается последняя цифра числа.',
        code: 'n = 472\ns = 0\nwhile n > 0:\n    s += n % 10\n    n //= 10',
        columns: ['n % 10', 's', 'новое n'],
        rows: [
          { step: 'Итерация 1', cells: [{ value: '2' }, { value: '2' }, { value: '47' }] },
          { step: 'Итерация 2', cells: [{ value: '7' }, { value: '9', editable: true }, { value: '4', editable: true }] },
          { step: 'Итерация 3', cells: [{ value: '4' }, { value: '13', editable: true }, { value: '0' }] },
        ],
        hint: '47 % 10 = 7 (s станет 2 + 7 = 9), затем 47 // 10 = 4. На третьем шаге s = 9 + 4 = 13.',
        explanation: 'За три шага while разобрал число 472 → 47 → 4 → 0 и накопил сумму цифр 13.',
      },
      {
        kind: 'bugfix',
        id: 'act-2-3-bug',
        title: 'Спаси программу от бесконечного цикла',
        prompt: 'Этот код должен посчитать сумму цифр числа n, но он зависает навсегда. Найди строку с ошибкой!',
        lines: [
          'n = 472',
          's = 0',
          'while n > 0:',
          '    s += n % 10',
          '    n = n % 10',
          'print(s)',
        ],
        bugLineIndex: 4,
        fixOptions: [
          '    n = n // 10',
          '    n = n - 10',
          '    s += n // 10',
        ],
        correctFixIndex: 0,
        explanation: 'Чтобы отбросить последнюю цифру и уменьшать число до нуля, нужно целочисленное деление n = n // 10.',
      },
      {
        kind: 'order',
        id: 'act-2-3-ord',
        title: 'Собери счётчик цифр числа',
        prompt: 'Расположи строки так, чтобы цикл while посчитал количество цифр в числе n.',
        correctLines: [
          'n = 5089',
          'k = 0',
          'while n > 0:',
          '    k += 1',
          '    n //= 10',
          'print(k)',
        ],
        explanation: 'Обнуляем счётчик k, пока n > 0 увеличиваем k и отбрасываем последнюю цифру через n //= 10.',
      },
    ],
  },

  'l-3-1': {
    openingHook: 'В Python строка — как поезд из пронумерованных вагонов. Пора научиться брать срезы!',
    studentPrompts: [
      'Почему нумерация символов начинается с 0?',
      'Покажи пример с индексами и s[-1]!',
      'Ясно: s[0] — первый символ, s[-1] — последний!',
    ],
    mascotReactionOnRun: 'Отлично! Отрицательный индекс -1 всегда мгновенно достаёт последнюю букву.',
    blockDialogues: [
      {
        studentPrompts: [
          'Почему нумерация символов начинается с 0?',
          'Покажи пример с индексами и s[-1]!',
          'Ясно: s[0] — первый символ, s[-1] — последний!',
        ],
        mascotReactionOnRun: 'Отлично! Отрицательный индекс -1 всегда мгновенно достаёт последнюю букву.',
      },
      {
        studentPrompts: [
          'Как работают срезы s[start:stop:step]?',
          'Покажи, как вырезать кусок и перевернуть строку!',
          's[::-1] — это действительно удобно!',
        ],
        mascotReactionOnRun: 'Видишь? Срез s[a:b] берёт от a до b-1, а шаг -1 разворачивает строку задом наперёд.',
      },
    ],
    formatLabel: 'Соедини срезы + Заполни срез + Предскажи вывод',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'match',
        id: 'act-3-1-match',
        title: 'Срезы строки s = "PYTHON"',
        prompt: 'Соедини срез с подстрокой, которую он вернёт для s = "PYTHON".',
        pairs: [
          { left: 's[0]', right: '"P"' },
          { left: 's[-1]', right: '"N"' },
          { left: 's[1:4]', right: '"YTH"' },
          { left: 's[::-1]', right: '"NOHTYP"' },
        ],
        explanation: 'Индексы начинаются с 0, индекс -1 — последний символ, правая граница среза не включается.',
      },
      {
        kind: 'fill_blanks',
        id: 'act-3-1-fill',
        title: 'Проверка слова на палиндром в одну строку',
        prompt: 'Заполни пропуски, чтобы проверить, читается ли слово одинаково слева направо и наоборот.',
        template: 'word = "РАДАР"\nis_pal = (word {{0}} word[{{1}}])\nprint(is_pal)',
        answers: ['==', '::-1'],
        distractors: ['=', ':1', '-1'],
        hint: 'Для сравнения нужно ==, а чтобы перевернуть строку целиком — срез [::-1].',
        explanation: 'word[::-1] переворачивает "РАДАР" в "РАДАР", сравнение через == даёт True.',
      },
      {
        kind: 'predict',
        id: 'act-3-1-pred',
        title: 'Прочитай срез с шагом',
        prompt: 'Что выведет этот фрагмент со срезом?',
        code: 'w = "ИНФОРМАТИКА"\nprint(w[0:5:2])',
        expectedOutput: 'ИФР',
        hint: 'Возьми символы с индексами 0, 2 и 4.',
        explanation: 'Индекс 0 — И, индекс 2 — Ф, индекс 4 — Р. Итог: ИФР.',
      },
    ],
  },

  'l-3-2': {
    openingHook: 'Методы строк — твоё главное оружие для ЕГЭ №12 и №24. Давай освоим count, replace и split!',
    studentPrompts: [
      'Меняет ли replace исходную строку?',
      'Покажи пример с третьим параметром replace!',
      'Понял! Нужно сохранять результат в переменную!',
    ],
    mascotReactionOnRun: 'Запомни: s.replace(old, new, 1) заменяет ровно ОДНО вхождение слева — это ключ к ЕГЭ №12!',
    blockDialogues: [
      {
        studentPrompts: [
          'Меняет ли replace исходную строку?',
          'Покажи пример с count и replace(..., 1)!',
          'Понял! Результат replace нужно сохранять в переменную!',
        ],
        mascotReactionOnRun: 'Запомни: s.replace(old, new, 1) заменяет ровно ОДНО вхождение слева — это ключ к ЕГЭ №12!',
      },
      {
        studentPrompts: [
          'Как split() разрезает строку на части?',
          'Покажи пример разбиения строки на слова!',
          'Удобно: split() сразу делает список нужных кусков!',
        ],
        mascotReactionOnRun: 'Видишь, как split() мгновенно превратил целую строку в аккуратный список частей!',
      },
    ],
    formatLabel: 'Битва решений A/B + Блиц по строкам + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'spot_diff',
        id: 'act-3-2-diff',
        title: 'Битва решений: почему replace не сработал?',
        prompt: 'Программа должна заменить первую пару "11" на "2" и вывести "21". Какой вариант сработает правильно?',
        optionA: {
          label: 'Без присваивания',
          code: 's = "111"\ns.replace("11", "2", 1)\nprint(s)',
        },
        optionB: {
          label: 'С перезаписью s',
          code: 's = "111"\ns = s.replace("11", "2", 1)\nprint(s)',
        },
        correctSide: 'B',
        hint: 'Строки в Python неизменяемы — метод replace() не меняет s на месте, а возвращает новую строку.',
        explanation: 'Вариант A напечатает старую строку "111", потому что результат replace потерялся. Вариант B сохраняет новую строку в s и печатает "21".',
      },
      {
        kind: 'true_false',
        id: 'act-3-2-tf',
        title: 'Блиц по методам строк',
        prompt: 'Проверь, не попадёшься ли ты в частые ловушки при работе со строками.',
        statements: [
          {
            text: '"aaa".count("aa") вернёт 2.',
            isTrue: false,
            reason: 'Ложь! count() считает только НЕпересекающиеся вхождения, поэтому "aaa".count("aa") равно 1.',
          },
          {
            text: '"a,b,c".split(",") возвращает список из трёх строк ["a", "b", "c"].',
            isTrue: true,
            reason: 'Верно! split() разрезает строку по указанному разделителю.',
          },
          {
            text: 'В Python можно изменить первую букву строки командой s[0] = "K".',
            isTrue: false,
            reason: 'Ложь: строки неизменяемы (immutable), такая запись вызовет TypeError.',
          },
        ],
        explanation: 'Знание непересекающегося count() и неизменяемости строк спасает от обидных ошибок в ЕГЭ №24.',
      },
      {
        kind: 'predict',
        id: 'act-3-2-pred',
        title: 'Сколько элементов вернёт split?',
        prompt: 'Напиши число, которое напечатает программа.',
        code: 'text = "A--B--C--D"\nparts = text.split("--")\nprint(len(parts))',
        expectedOutput: '4',
        hint: 'Разбиение по "--" делит строку на список ["A", "B", "C", "D"].',
        explanation: 'В списке 4 элемента, поэтому len(parts) равно 4.',
      },
    ],
  },

  'l-3-3': {
    openingHook: 'Когда данных много, списки и множества set() спасают! Давай разберёмся, где что лучше.',
    studentPrompts: [
      'Что умеет список list помимо хранения элементов?',
      'Покажи пример с append, sum и max!',
      'Удобно: sum, min и max работают в одну команду!',
    ],
    mascotReactionOnRun: 'Смотри, как быстро встроенные sum(), min() и max() обработали весь список!',
    blockDialogues: [
      {
        studentPrompts: [
          'Что умеет список list помимо хранения элементов?',
          'Покажи пример с append, sum и max!',
          'Удобно: sum, min и max работают в одну команду!',
        ],
        mascotReactionOnRun: 'Смотри, как быстро встроенные sum(), min() и max() обработали весь список!',
      },
      {
        studentPrompts: [
          'Чем множество set() полезнее списка?',
          'Покажи, как set() убирает дубликаты!',
          'Отлично, len(set(s)) — быстрый подсчёт уникальных!',
        ],
        mascotReactionOnRun: 'Множество мгновенно убрало все повторы — это часто пригождается в ЕГЭ №8 и №17.',
      },
    ],
    formatLabel: 'Классификация + Заполни пропуски + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'classify',
        id: 'act-3-3-cls',
        title: 'Список list или множество set?',
        prompt: 'Разложи задачи и свойства по подходящей структуре данных Python.',
        buckets: [
          { id: 'list', label: 'Список [ ]', hint: 'Порядок и индексы' },
          { id: 'set', label: 'Множество set()', hint: 'Только уникальные' },
        ],
        items: [
          { id: 's1', label: 'Обращение по индексу a[0]', bucketId: 'list' },
          { id: 's2', label: 'Автоматически удаляет дубликаты', bucketId: 'set' },
          { id: 's3', label: 'nums.append(7)', bucketId: 'list' },
          { id: 's4', label: 'len(set("АББА")) == 2', bucketId: 'set' },
          { id: 's5', label: 'Сохраняет все повторы подряд', bucketId: 'list' },
        ],
        explanation: 'Списки нужны для порядка, индексов и пар соседей (ЕГЭ №17), а множества — для уникальности и быстрого поиска (ЕГЭ №8 и №25).',
      },
      {
        kind: 'fill_blanks',
        id: 'act-3-3-fill',
        title: 'Найди количество разных букв',
        prompt: 'Дополни программу так, чтобы убрать дубликаты и вывести число уникальных букв.',
        template: 'word = "БАРАБАН"\nunique = {{0}}(word)\nprint({{1}}(unique))',
        answers: ['set', 'len'],
        distractors: ['list', 'sum', 'count'],
        hint: 'set() оставляет уникальные символы, а len() считает их количество.',
        explanation: 'set("БАРАБАН") содержит 4 разные буквы (Б, А, Р, Н), и len() напечатает 4.',
      },
      {
        kind: 'predict',
        id: 'act-3-3-pred',
        title: 'Уникальные символы слова',
        prompt: 'Какое число выведет программа?',
        code: 'word = "ИНФОРМАТИКА"\nprint(len(set(word)))',
        expectedOutput: '9',
        hint: 'Посчитай, сколько разных букв в слове ИНФОРМАТИКА (И и А повторяются).',
        explanation: 'Всего 11 букв, но И и А встречаются по 2 раза — уникальных букв ровно 9.',
      },
    ],
  },

  'l-4-1': {
    openingHook: 'Хочешь писать циклы и фильтры в одну изящную строчку? Познакомься с генераторами списков!',
    studentPrompts: [
      'Как читается такая запись в квадратных скобках?',
      'Покажи пример с условием if внутри!',
      'Ого, это экономит кучу времени на ЕГЭ!',
    ],
    mascotReactionOnRun: 'Коротко, чисто и читается почти как обычная фраза: «взять x*x для x из range, если...».',
    formatLabel: 'Заполни генератор + Битва решений + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'fill_blanks',
        id: 'act-4-1-fill',
        title: 'Собери генератор квадратов чётных чисел',
        prompt: 'Заполни пропуски в одну строчку, чтобы получить список [4, 16, 36].',
        template: 'squares = [x {{0}} 2 {{1}} x in range(1, 7) {{2}} x % 2 == 0]\nprint(squares)',
        answers: ['**', 'for', 'if'],
        distractors: ['*', 'while', 'and'],
        hint: 'Схема генератора: [выражение for переменная in диапазон if условие].',
        explanation: 'Для x = 2, 4, 6 возводим в квадрат через ** 2 и получаем [4, 16, 36].',
      },
      {
        kind: 'spot_diff',
        id: 'act-4-1-diff',
        title: 'Битва решений: где правильный синтаксис фильтра?',
        prompt: 'Нужно получить сумму всех положительных чисел из списка nums. Какой вариант корректен в Python?',
        optionA: {
          label: 'if после for',
          code: 'nums = [-3, 5, -1, 4]\nprint(sum(x for x in nums if x > 0))',
        },
        optionB: {
          label: 'if перед for',
          code: 'nums = [-3, 5, -1, 4]\nprint(sum(x if x > 0 for x in nums))',
        },
        correctSide: 'A',
        hint: 'Когда условие if просто фильтрует элементы (без else), оно всегда ставится В КОНЦЕ после for.',
        explanation: 'Вариант A выводит 9. Вариант B вызывает SyntaxError, потому что if перед for требует обязательного else.',
      },
      {
        kind: 'predict',
        id: 'act-4-1-pred',
        title: 'Считаем сумму генератора',
        prompt: 'Что напечатает эта одна строчка?',
        code: 'print(sum(x for x in range(1, 10) if x % 3 == 0))',
        expectedOutput: '18',
        hint: 'От 1 до 9 на 3 делятся числа 3, 6 и 9.',
        explanation: '3 + 6 + 9 = 18. Генератор внутри sum() не требует даже квадратных скобок.',
      },
    ],
  },

  'l-4-2': {
    openingHook: 'Функции def позволяют один раз описать алгоритм и вызывать его сколько угодно раз!',
    studentPrompts: [
      'Чем return отличается от print?',
      'Покажи, как функция возвращает значение!',
      'Всё ясно: без return функция отдаёт None!',
    ],
    mascotReactionOnRun: 'Функция вернула результат через return, и мы смогли использовать его в формуле дальше.',
    blockDialogues: [
      {
        studentPrompts: [
          'Чем return отличается от print?',
          'Покажи, как функция возвращает значение!',
          'Всё ясно: без return функция отдаёт None!',
        ],
        mascotReactionOnRun: 'Функция вернула результат через return, и мы смогли использовать его в формуле дальше.',
      },
      {
        studentPrompts: [
          'Почему для проверки простоты хватает цикла до √N?',
          'Покажи быструю функцию is_prime(n) в коде!',
          'Круто: проверка до int(n ** 0.5) + 1 работает мгновенно!',
        ],
        mascotReactionOnRun: 'Видишь, как быстро функция проверила числа — этот шаблон пригодится в ЕГЭ №25!',
      },
    ],
    formatLabel: 'Охота на баг + Блиц return/print + Собери функцию',
    flow: ['theory:0', 'activity:0', 'activity:1', 'theory:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'bugfix',
        id: 'act-4-2-bug',
        title: 'Куда пропал результат функции?',
        prompt: 'Мы хотим сложить f(3) + f(4) и получить 25, но возникает ошибка с None. Найди баг!',
        lines: [
          'def f(x):',
          '    print(x * x)',
          'print(f(3) + f(4))',
        ],
        bugLineIndex: 1,
        fixOptions: [
          '    return x * x',
          '    x = x * x',
          '    print(x + x)',
        ],
        correctFixIndex: 0,
        explanation: 'print() только выводит на экран, а чтобы вернуть число в выражение f(3) + f(4), нужен return.',
      },
      {
        kind: 'true_false',
        id: 'act-4-2-tf',
        title: 'Блиц: секреты def и return',
        prompt: 'Определи, какие утверждения о функциях в Python верны.',
        statements: [
          {
            text: 'После выполнения команды return работа функции немедленно завершается.',
            isTrue: true,
            reason: 'Верно! Любой код внутри функции, написанный после сработавшего return, не выполнится.',
          },
          {
            text: 'Если в функции нет return, она возвращает число 0.',
            isTrue: false,
            reason: 'Ложь: функция без return всегда возвращает специальное значение None.',
          },
          {
            text: 'Одна функция может вызывать другую функцию (и даже саму себя).',
            isTrue: true,
            reason: 'Да! На этом строится вся рекурсия в ЕГЭ №16 и №23.',
          },
        ],
        explanation: 'Понимание return и None избавит от большинства загадочных ошибок при написании функций.',
      },
      {
        kind: 'order',
        id: 'act-4-2-ord',
        title: 'Собери функцию суммы цифр',
        prompt: 'Сложи строки в рабочую функцию digit_sum(n).',
        correctLines: [
          'def digit_sum(n):',
          '    s = 0',
          '    while n > 0:',
          '        s += n % 10',
          '        n //= 10',
          '    return s',
        ],
        explanation: 'Внутри функции объявляем локальную переменную s, крутим цикл и в конце делаем return s.',
      },
    ],
  },

  'l-4-3': {
    openingHook: 'Последний шаг перед задачами ЕГЭ! Изучим bin/int, функцию all() и полезные модули.',
    studentPrompts: [
      'Как быстро перевести число в двоичную и обратно?',
      'Покажи bin() и int(s, base) на примере!',
      'Запомнил: bin(n)[2:] убирает 0b!',
    ],
    mascotReactionOnRun: 'Заметь срез [2:] у bin(n) — он убирает технический префикс "0b".',
    blockDialogues: [
      {
        studentPrompts: [
          'Как быстро перевести число в двоичную и обратно?',
          'Покажи bin() и int(s, base) на примере!',
          'Запомнил: bin(n)[2:] убирает 0b!',
        ],
        mascotReactionOnRun: 'Заметь срез [2:] у bin(n) — он убирает технический префикс "0b".',
      },
      {
        studentPrompts: [
          'Зачем нужны all() и модуль itertools?',
          'Покажи пример с all() и product()!',
          'Готово! Теперь мы полностью готовы к заданиям ЕГЭ!',
        ],
        mascotReactionOnRun: 'Отлично! all() и itertools сэкономят кучу времени в заданиях №8 и №15.',
      },
    ],
    formatLabel: 'Соедини пары + Классификация all/any + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'match',
        id: 'act-4-3-match',
        title: 'Инструменты для ЕГЭ',
        prompt: 'Соедини встроенную функцию Python с её результатом.',
        pairs: [
          { left: 'bin(10)[2:]', right: '"1010"' },
          { left: 'int("101", 2)', right: '5' },
          { left: 'all([True, False])', right: 'False' },
          { left: 'any([False, True])', right: 'True' },
        ],
        explanation: 'bin()[2:] переводит в двоичную строку, int(s, base) — обратно в десятичное число.',
      },
      {
        kind: 'classify',
        id: 'act-4-3-cls',
        title: 'Что вернут all() и any()?',
        prompt: 'Разложи вызовы на те, которые вернут True, и те, которые вернут False.',
        buckets: [
          { id: 't', label: 'Вернёт True' },
          { id: 'f', label: 'Вернёт False' },
        ],
        items: [
          { id: 'a1', label: 'all([2 > 1, 5 > 3])', bucketId: 't' },
          { id: 'a2', label: 'all([2 > 1, 5 < 3])', bucketId: 'f' },
          { id: 'a3', label: 'any([False, 4 == 4])', bucketId: 't' },
          { id: 'a4', label: 'any([1 > 9, 2 > 9])', bucketId: 'f' },
        ],
        explanation: 'all() требует истинности ВСЕХ элементов, а any() достаточно хотя бы ОДНОГО True.',
      },
      {
        kind: 'predict',
        id: 'act-4-3-pred',
        title: 'Из троичной в десятичную',
        prompt: 'Какое десятичное число напечатает int("120", 3)?',
        code: 'print(int("120", 3))',
        expectedOutput: '15',
        hint: '1 * 3^2 + 2 * 3^1 + 0 * 3^0 = 9 + 6 + 0.',
        explanation: 'В троичной системе 120₃ = 1·9 + 2·3 + 0 = 15.',
      },
    ],
  },

  'l-5-1': {
    openingHook: 'Открываем Часть 2 — ЕГЭ! В задании №14 числа бывают огромными, а Python считает их точно без переполнения.',
    studentPrompts: [
      'Как перевести число в систему с основанием 7 или 5?',
      'Покажи рабочий цикл подсчёта цифр!',
      'Понял! % base и // base работают для любой системы!',
    ],
    mascotReactionOnRun: 'Python легко возводит в большие степени и раскладывает число по основанию за долю секунды.',
    blockDialogues: [
      {
        studentPrompts: [
          'Как перевести число в систему с основанием 7 или 5?',
          'Покажи рабочий цикл подсчёта цифр!',
          'Понял! % base и // base работают для любой системы!',
        ],
        mascotReactionOnRun: 'Python легко возводит в большие степени и раскладывает число по основанию за долю секунды.',
      },
      {
        studentPrompts: [
          'Как искать неизвестную цифру x в уравнении?',
          'Покажи перебор алфавита с int(..., base)!',
          'Запомнил: в конце проверяем, просят x или частное!',
        ],
        mascotReactionOnRun: 'Перебор строки цифр и int(..., base) решает этот тип ЕГЭ №14 буквально в 5 строк!',
      },
    ],
    formatLabel: 'ЕГЭ №14 · Трассировка перевода + Заполни шаблон + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'trace',
        id: 'act-5-1-trace',
        title: 'Перевод числа 39 в 5-ричную систему',
        prompt: 'Проследи работу алгоритма перевода через % 5 и // 5 — заполни пропущенные остатки и частные.',
        code: 'n = 39\nwhile n > 0:\n    digit = n % 5\n    n //= 5',
        columns: ['цифра (n % 5)', 'новое n (n // 5)'],
        rows: [
          { step: 'Шаг 1 (n=39)', cells: [{ value: '4', editable: true }, { value: '7', editable: true }] },
          { step: 'Шаг 2 (n=7)', cells: [{ value: '2' }, { value: '1', editable: true }] },
          { step: 'Шаг 3 (n=1)', cells: [{ value: '1' }, { value: '0' }] },
        ],
        hint: '39 = 5 * 7 + 4 (остаток 4, частное 7). Затем 7 = 5 * 1 + 2 (частное 1).',
        explanation: 'Читая остатки снизу вверх, получаем 39₁₀ = 124₅ (1·25 + 2·5 + 4 = 39).',
      },
      {
        kind: 'fill_blanks',
        id: 'act-5-1-fill',
        title: 'Заполни шаблон ЕГЭ №14 для системы с основанием 7',
        prompt: 'Вставь нужные элементы, чтобы посчитать количество цифр 6 в 7-ричной записи числа.',
        template: 'n = 7**12 + 7**4 - 1\ncnt = 0\nwhile n > 0:\n    if n {{0}} 7 == {{1}}:\n        cnt += 1\n    n {{2}} 7\nprint(cnt)',
        answers: ['%', '6', '//='],
        distractors: ['//', '7', '/='],
        hint: 'Цифру даёт остаток % 7, ищем шестёрки (== 6), а переходим к следующему разряду через //= 7.',
        explanation: 'Универсальный шаблон ЕГЭ №14 работает для любого основания: меняем только число 7 и искомую цифру.',
      },
      {
        kind: 'predict',
        id: 'act-5-1-pred',
        title: 'Сколько единиц в двоичной записи?',
        prompt: 'Что выведет этот короткий способ подсчёта единиц?',
        code: 'n = 2**5 + 2**2 + 1\nprint(bin(n).count("1"))',
        expectedOutput: '3',
        hint: 'Каждая различная степень двойки даёт ровно одну единицу в двоичной записи.',
        explanation: '32 + 4 + 1 = 37 = 100101₂ — ровно 3 единицы.',
      },
    ],
  },

  'l-5-2': {
    openingHook: 'Задание №5 — настоящий подарок на ЕГЭ! Мы просто перебираем N и моделируем алгоритм из условия.',
    studentPrompts: [
      'Какая главная схема для №5?',
      'Покажи на живом примере с bin()!',
      'Ага, и первый подходящий ответ останавливаем через break!',
    ],
    mascotReactionOnRun: 'Моделирование на Python исключает ошибки ручного перевода в двоичную систему.',
    formatLabel: 'ЕГЭ №5 · Трассировка алгоритма + Битва решений + Мини-тест',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'quiz:1', 'challenge'],
    activities: [
      {
        kind: 'trace',
        id: 'act-5-2-trace',
        title: 'Прогони автомат ЕГЭ №5 для N = 5',
        prompt: 'Алгоритм переводит N в двоичную запись, дописывает сумму цифр по модулю 2 и переводит обратно в десятичную. Заполни пропуски!',
        code: 'n = 5\nb = bin(n)[2:]       # "101"\nb = b + str(b.count("1") % 2)\nr = int(b, 2)',
        columns: ['Значение'],
        rows: [
          { step: 'bin(5)[2:]', cells: [{ value: '101' }] },
          { step: 'b.count("1") % 2', cells: [{ value: '0', editable: true }] },
          { step: 'новая строка b', cells: [{ value: '1010', editable: true }] },
          { step: 'итог r = int(b, 2)', cells: [{ value: '10', editable: true }] },
        ],
        hint: 'В "101" две единицы (2 % 2 = 0), дописываем "0" → "1010"₂ = 8 + 2 = 10.',
        explanation: 'Дописывание "0" справа к двоичному числу просто умножает его на 2: 5 → 10.',
      },
      {
        kind: 'spot_diff',
        id: 'act-5-2-diff',
        title: 'Битва решений: ловушка префикса "0b" в ЕГЭ №5',
        prompt: 'Алгоритм должен развернуть двоичную запись числа 12 ("1100" → "0011") и перевести её в десятичную (3). Какой код не упадёт с ошибкой?',
        optionA: {
          label: 'Без среза [2:]',
          code: 'n = 12\nb = bin(n)\nb = b[::-1]\nprint(int(b, 2))',
        },
        optionB: {
          label: 'Со срезом [2:]',
          code: 'n = 12\nb = bin(n)[2:]\nb = b[::-1]\nprint(int(b, 2))',
        },
        correctSide: 'B',
        hint: 'Если перевернуть строку "0b1100" без среза, получится "0011b0" — это уже не двоичное число!',
        explanation: 'В варианте A переворот превращает "0b1100" в "0011b0", и int() падает с ValueError. Вариант B честно печатает 3.',
      },
    ],
  },

  'l-5-3': {
    openingHook: 'В задании №12 исполнитель «Редактор» заменяет подстроки. На Python оно решается в 6 строк!',
    studentPrompts: [
      'Как перевести «ПОКА нашлось» в Python?',
      'Покажи цикл while с replace(..., 1)!',
      'Обязательно ставить единицу в replace — запомнил!',
    ],
    mascotReactionOnRun: 'Смотри, как быстро редактор свернул длинную строку по правилам условия.',
    formatLabel: 'ЕГЭ №12 · Битва решений + Собери Редактор',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'challenge'],
    activities: [
      {
        kind: 'spot_diff',
        id: 'act-5-3-diff',
        title: 'Битва решений: самая частая ошибка в ЕГЭ №12',
        prompt: 'Исполнитель заменяет ОДНО левое вхождение "11" на "2", а если нет "11", то ничего. Для s = "1111" после первого шага должно стать "211", но затем ещё шаг. Какой код точно моделирует Редактор при условии пошагового if/else?',
        optionA: {
          label: 'replace с третьим аргументом 1',
          code: 's = "1" * 7\nwhile "111" in s:\n    s = s.replace("111", "2", 1)\n    s = s.replace("21", "1", 1)\nprint(s)',
        },
        optionB: {
          label: 'replace без аргумента 1',
          code: 's = "1" * 7\nwhile "111" in s:\n    s = s.replace("111", "2")\n    s = s.replace("21", "1")\nprint(s)',
        },
        correctSide: 'A',
        hint: 'В условии ЕГЭ №12 команда «заменить (v, w)» всегда меняет ТОЛЬКО ПЕРВОЕ левое вхождение.',
        explanation: 'Без единицы replace меняет сразу ВСЕ вхождения за раз, что часто даёт неверный ответ (сравни вывод A и B кнопкой выше!).',
      },
      {
        kind: 'order',
        id: 'act-5-3-ord',
        title: 'Собери алгоритм Редактора',
        prompt: 'Собери корректный цикл обработки строки для исполнителя.',
        correctLines: [
          's = "8" * 20',
          'while "888" in s or "222" in s:',
          '    if "888" in s:',
          '        s = s.replace("888", "2", 1)',
          '    else:',
          '        s = s.replace("222", "8", 1)',
          'print(s)',
        ],
        explanation: 'Цикл while проверяет оба условия через or, а внутри if/else выполняется ровно одна замена за шаг.',
      },
    ],
  },

  'l-6-1': {
    openingHook: 'Задание №2 — таблицы истинности! Вместо ручных расчётов переберём все 0 и 1 вложенными циклами.',
    studentPrompts: [
      'Как записать импликацию (→) в Python?',
      'Покажи вывод таблицы истинности!',
      'x <= y вместо импликации — гениально просто!',
    ],
    mascotReactionOnRun: 'Заметь: для чисел 0 и 1 выражение x <= y в точности совпадает с логическим следованием x → y!',
    formatLabel: 'ЕГЭ №2 · Соедини операции + Блиц по логике + Заполни таблицу',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'match',
        id: 'act-6-1-match',
        title: 'Перевод алгебры логики в Python',
        prompt: 'Соедини логическую операцию ЕГЭ с её записью для 0/1 в Python.',
        pairs: [
          { left: 'x → y (импликация)', right: 'x <= y' },
          { left: 'x ≡ y (эквиваленция)', right: 'x == y' },
          { left: 'x ∧ y (И)', right: 'x and y' },
          { left: '¬x (НЕ)', right: 'not x' },
        ],
        explanation: 'Не забывай ставить скобки вокруг <= и ==, если рядом есть and, or или not!',
      },
      {
        kind: 'true_false',
        id: 'act-6-1-tf',
        title: 'Блиц по импликации и скобкам (ЕГЭ №2)',
        prompt: 'Проверь, как ведут себя логические операции для 0 и 1.',
        statements: [
          {
            text: 'Импликация x → y ложна только в одном случае: когда x = 1, а y = 0.',
            isTrue: true,
            reason: 'Да! И именно при x = 1, y = 0 выражение 1 <= 0 даёт False — полное совпадение.',
          },
          {
            text: 'Запись x == y <= z безопасна без скобок в ЕГЭ №2.',
            isTrue: false,
            reason: 'Ложь! В Python сравнения связываются в цепочку (x == y and y <= z) — всегда ставь скобки: (x == y) <= z.',
          },
          {
            text: 'Вложенные циклы for x in 0, 1: for y in 0, 1: перебирают все 4 пары значений.',
            isTrue: true,
            reason: 'Верно! Это самый короткий и читаемый способ построить таблицу истинности.',
          },
        ],
        explanation: 'Главное правило ЕГЭ №2 на Python — не скупиться на скобки вокруг каждой логической операции.',
      },
      {
        kind: 'fill_blanks',
        id: 'act-6-1-fill',
        title: 'Заполни генератор таблицы истинности',
        prompt: 'Вставь пропуски для вывода строк, где (x → y) ∧ ¬z истинно.',
        template: 'for x in 0, 1:\n    for y in 0, 1:\n        for z in 0, 1:\n            if (x {{0}} y) {{1}} ({{2}} z):\n                print(x, y, z)',
        answers: ['<=', 'and', 'not'],
        distractors: ['>=', 'or', '=='],
        hint: 'Импликация это <=, конъюнкция (∧) — and, отрицание (¬) — not.',
        explanation: 'Этот мини-шаблон мгновенно печатает все подходящие строки таблицы истинности для ЕГЭ №2.',
      },
    ],
  },

  'l-6-2': {
    openingHook: 'В задании №8 нужно считать комбинации слов и чисел. Модуль itertools переберёт их все без ошибок!',
    studentPrompts: [
      'Когда брать product, а когда permutations?',
      'Покажи перебор слов с повторениями!',
      'Теперь я точно не перепутаю product и permutations!',
    ],
    mascotReactionOnRun: 'product(..., repeat=k) даёт слова с повторами букв, а permutations — только перестановки без повторов.',
    formatLabel: 'ЕГЭ №8 · Классификация itertools + Заполни шаблон + Мини-тест',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'quiz:1', 'challenge'],
    activities: [
      {
        kind: 'classify',
        id: 'act-6-2-cls',
        title: 'product или permutations?',
        prompt: 'Прочитай формулировку из условия ЕГЭ №8 и выбери нужную функцию itertools.',
        buckets: [
          { id: 'prod', label: 'product(..., repeat=k)', hint: 'С повторами' },
          { id: 'perm', label: 'permutations(...)', hint: 'Без повторов' },
        ],
        items: [
          { id: 'p1', label: 'Каждая буква может встречаться сколько угодно раз', bucketId: 'prod' },
          { id: 'p2', label: 'Все буквы в слове используются ровно по 1 разу', bucketId: 'perm' },
          { id: 'p3', label: '5-значные числа с возможными одинаковыми цифрами', bucketId: 'prod' },
          { id: 'p4', label: 'Перестановки букв слова "КОД"', bucketId: 'perm' },
        ],
        explanation: 'Если элементы могут повторяться — всегда product(..., repeat=k). Если все позиции уникальны — permutations().',
      },
      {
        kind: 'fill_blanks',
        id: 'act-6-2-fill',
        title: 'Собери счётчик слов для ЕГЭ №8',
        prompt: 'Дополни код, считающий 3-буквенные слова из "АБВ", в которых буква "А" встречается ровно 1 раз.',
        template: 'from itertools import {{0}}\ncnt = 0\nfor p in product("АБВ", {{1}}=3):\n    w = "".{{2}}(p)\n    if w.count("А") == 1:\n        cnt += 1\nprint(cnt)',
        answers: ['product', 'repeat', 'join'],
        distractors: ['permutations', 'length', 'split'],
        hint: 'Буквы могут повторяться (product), длину задаёт repeat=3, а склеивает кортеж "".join(p).',
        explanation: 'Код перебирает все 27 слов и находит ровно 12 слов с одной буквой "А".',
      },
    ],
  },

  'l-6-3': {
    openingHook: 'Задание №15 пугает формулой с параметром A, но на Python оно сводится к одной функции all()!',
    studentPrompts: [
      'Как проверить, что формула верна для всех x?',
      'Покажи шаблон с перебором A и all()!',
      'Выглядит супер-понятно!',
    ],
    mascotReactionOnRun: 'Функция all() сама остановится на первом ложном x, поэтому перебор работает молниеносно.',
    formatLabel: 'ЕГЭ №15 · Собери шаблон + Битва решений A/B + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'order',
        id: 'act-6-3-ord',
        title: 'Собери шаблон ЕГЭ №15',
        prompt: 'Расположи строки так, чтобы найти наименьшее натуральное A.',
        correctLines: [
          'for a in range(1, 200):',
          '    ok = all((x + a >= 50) for x in range(1, 100))',
          '    if ok:',
          '        print(a)',
          '        break',
        ],
        explanation: 'Перебираем A по возрастанию, проверяем формулу для всех x через all() и выходим при первом успехе.',
      },
      {
        kind: 'spot_diff',
        id: 'act-6-3-diff',
        title: 'Битва решений: all() или any() в ЕГЭ №15?',
        prompt: 'Нужно найти наименьшее A, при котором (x + A >= 15) истинно ДЛЯ ЛЮБОГО натурального x от 1 до 50.',
        optionA: {
          label: 'Проверка через any()',
          code: 'for a in range(1, 30):\n    if any(x + a >= 15 for x in range(1, 51)):\n        print(a)\n        break',
        },
        optionB: {
          label: 'Проверка через all()',
          code: 'for a in range(1, 30):\n    if all(x + a >= 15 for x in range(1, 51)):\n        print(a)\n        break',
        },
        correctSide: 'B',
        hint: 'Фраза «тождественно истинно (для любого x)» в Python переводится строго через all().',
        explanation: 'Вариант A ошибочно вернёт a = 1 (ведь при x = 50 условие 50 + 1 >= 15 уже верно). Вариант B проверяет ВСЕ x и находит верный ответ 14.',
      },
      {
        kind: 'predict',
        id: 'act-6-3-pred',
        title: 'Минимальное A для неравенства',
        prompt: 'Какое число напечатает этот мини-вариант ЕГЭ №15?',
        code: 'for a in range(1, 30):\n    if all(x + a >= 10 for x in range(1, 20)):\n        print(a)\n        break',
        expectedOutput: '9',
        hint: 'Самое «трудное» значение — x = 1. Нужно, чтобы 1 + a >= 10.',
        explanation: 'При x = 1 неравенство 1 + a >= 10 выполняется впервые при a = 9.',
      },
    ],
  },

  'l-7-1': {
    openingHook: 'Рекурсия правит заданиями №16 и №23! Главное правило — чёткий базовый случай остановки.',
    studentPrompts: [
      'Зачем в рекурсии ЕГЭ №16 нужен @lru_cache?',
      'Покажи рекурсивную функцию F(n) с кэшем!',
      'Ясно: сначала базовый случай, сверху @lru_cache!',
    ],
    mascotReactionOnRun: 'Смотри, как мгновенно вычислилась рекурсия с @lru_cache — без кэша она бы зависла!',
    blockDialogues: [
      {
        studentPrompts: [
          'Зачем в рекурсии ЕГЭ №16 нужен @lru_cache?',
          'Покажи рекурсивную функцию F(n) с кэшем!',
          'Ясно: сначала базовый случай, сверху @lru_cache!',
        ],
        mascotReactionOnRun: 'Смотри, как мгновенно вычислилась рекурсия с @lru_cache — без кэша она бы зависла!',
      },
      {
        studentPrompts: [
          'Как устроена функция траекторий f(curr, end)?',
          'Покажи обязательную и запретную вершину в №23!',
          'Всё ясно: участки через обязательную точку перемножаем!',
        ],
        mascotReactionOnRun: 'Заметь, как красиво раскладываются ветви: сумма вызовов команд даёт точное число программ.',
      },
    ],
    formatLabel: 'ЕГЭ №16 и №23 · Трассировка рекурсии + Охота на баг',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'challenge'],
    activities: [
      {
        kind: 'trace',
        id: 'act-7-1-trace',
        title: 'Трассировка рекурсии f(n)',
        prompt: 'Вычисли значения рекурсивной функции снизу вверх от базового случая f(1) до f(4).',
        code: 'def f(n):\n    if n <= 1: return 1\n    return f(n - 1) + n',
        columns: ['Значение f(n)'],
        rows: [
          { step: 'f(1)', cells: [{ value: '1' }] },
          { step: 'f(2) = f(1) + 2', cells: [{ value: '3', editable: true }] },
          { step: 'f(3) = f(2) + 3', cells: [{ value: '6', editable: true }] },
          { step: 'f(4) = f(3) + 4', cells: [{ value: '10', editable: true }] },
        ],
        hint: 'Каждый раз прибавляй n к предыдущему результату: 1 → 1+2=3 → 3+3=6 → 6+4=10.',
        explanation: 'Понимание того, как рекурсия разворачивается от базового случая, помогает мгновенно проверять №16 и №23.',
      },
      {
        kind: 'bugfix',
        id: 'act-7-1-bug',
        title: 'Найди ошибку в траектории ЕГЭ №23',
        prompt: 'Траектория НЕ должна проходить через 10, но функция считает лишние пути. Где ошибка?',
        lines: [
          'def f(a, b):',
          '    if a > b: return 0',
          '    if a == b: return 1',
          '    return f(a + 1, b) + f(a * 2, b)',
        ],
        bugLineIndex: 1,
        fixOptions: [
          '    if a > b or a == 10: return 0',
          '    if a > b and a == 10: return 0',
          '    if a == 10: return 1',
        ],
        correctFixIndex: 0,
        explanation: 'Если мы перешагнули цель ИЛИ попали в запрещённое число 10, ветвь сразу возвращает 0.',
      },
    ],
  },

  'l-7-2': {
    openingHook: 'В №17 мы смотрим соседние пары элементов, а в №24 ищем самые длинные подпоследовательности в строке!',
    studentPrompts: [
      'Как удобно проверить «ровно один из двух» в ЕГЭ №17?',
      'Покажи перебор соседних пар в коде!',
      'Понятно: цикл идёт до len(a) - 1, а True + False == 1!',
    ],
    mascotReactionOnRun: 'Отлично! Сложение логических условий делает проверку пар в №17 короткой и надёжной.',
    blockDialogues: [
      {
        studentPrompts: [
          'Как удобно проверить «ровно один из двух» в ЕГЭ №17?',
          'Покажи перебор соседних пар в коде!',
          'Понятно: цикл идёт до len(a) - 1, а True + False == 1!',
        ],
        mascotReactionOnRun: 'Отлично! Сложение логических условий делает проверку пар в №17 короткой и надёжной.',
      },
      {
        studentPrompts: [
          'Как найти самую длинную подстроку без запретной пары?',
          'Покажи трюк с replace("XX", "X X") и split()!',
          'Супер: режем запретную пару пополам и берём max длины!',
        ],
        mascotReactionOnRun: 'Видишь? Разрез через пробел между буквами сохраняет края и решает №24 в пару строк!',
      },
    ],
    formatLabel: 'ЕГЭ №17 и №24 · Битва решений + Собери цикл',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'challenge'],
    activities: [
      {
        kind: 'spot_diff',
        id: 'act-7-2-diff',
        title: 'Битва решений: ловушка IndexError в ЕГЭ №17',
        prompt: 'Нужно посчитать количество соседних пар (a[i], a[i+1]) с нечётной суммой. Какой код не упадёт на последнем элементе?',
        optionA: {
          label: 'range(len(a))',
          code: 'a = [4, 7, 10, 3]\ncnt = 0\nfor i in range(len(a)):\n    if (a[i] + a[i + 1]) % 2 == 1:\n        cnt += 1\nprint(cnt)',
        },
        optionB: {
          label: 'range(len(a) - 1)',
          code: 'a = [4, 7, 10, 3]\ncnt = 0\nfor i in range(len(a) - 1):\n    if (a[i] + a[i + 1]) % 2 == 1:\n        cnt += 1\nprint(cnt)',
        },
        correctSide: 'B',
        hint: 'Когда i доходит до последнего индекса len(a) - 1, обращение к a[i + 1] выходит за пределы списка!',
        explanation: 'Вариант A падает с IndexError на последнем шаге. Вариант B проверяет пары (4,7), (7,10), (10,3) и печатает 3.',
      },
      {
        kind: 'order',
        id: 'act-7-2-ord',
        title: 'Собери поиск самой длинной цепочки букв X',
        prompt: 'Сложи алгоритм для ЕГЭ №24, находящий максимальное число подряд идущих X.',
        correctLines: [
          'cur = 0',
          'best = 0',
          'for ch in s:',
          '    if ch == "X":',
          '        cur += 1',
          '        best = max(best, cur)',
          '    else:',
          '        cur = 0',
        ],
        explanation: 'При совпадении символа увеличиваем cur и обновляем best; при любом другом символе сбрасываем cur в 0.',
      },
    ],
  },

  'l-7-3': {
    openingHook: 'Финальный босс курса — ЕГЭ №25! Ускорим поиск делителей в тысячи раз с помощью корня √N.',
    studentPrompts: [
      'Почему достаточно проверять делители только до √N?',
      'Покажи, как находить парный делитель n // d!',
      'Не забываем проверять d != n // d для полных квадратов!',
    ],
    mascotReactionOnRun: 'Вместо миллиона проверок — всего тысяча! Это секрет скорости всех задач №25.',
    formatLabel: 'ЕГЭ №25 · Заполни быстрый поиск + Блиц по делителям + Предскажи',
    flow: ['theory:0', 'activity:0', 'theory:1', 'activity:1', 'activity:2', 'challenge'],
    activities: [
      {
        kind: 'fill_blanks',
        id: 'act-7-3-fill',
        title: 'Собери быстрый поиск делителей до √N',
        prompt: 'Заполни пропуски так, чтобы найти все нетривиальные делители числа 36 без дублей.',
        template: 'n = 36\ndivs = {{0}}()\nfor d in range(2, int(n ** 0.5) {{1}} 1):\n    if n % d == 0:\n        divs.add(d)\n        divs.add(n {{2}} d)\nprint(len(divs))',
        answers: ['set', '+', '//'],
        distractors: ['list', '-', '%'],
        hint: 'Множество set() само уберёт повтор корня 6, правая граница требует + 1, а парный делитель — это n // d.',
        explanation: 'За 5 итераций находим все 7 нетривиальных делителей 36: 2, 3, 4, 6, 9, 12, 18.',
      },
      {
        kind: 'true_false',
        id: 'act-7-3-tf',
        title: 'Блиц по делителям (ЕГЭ №25)',
        prompt: 'Проверь три важнейших факта о делителях перед финальной задачей курса.',
        statements: [
          {
            text: 'Если не прибавить + 1 к int(n ** 0.5) в range(), то для n = 25 делитель 5 потеряется.',
            isTrue: true,
            reason: 'Верно! range(2, 5) остановится на 4 и пропустит сам корень 5.',
          },
          {
            text: 'У числа 16 чётное количество всех натуральных делителей.',
            isTrue: false,
            reason: 'Ложь: у любого полного квадрата нечётное число делителей (для 16 это 1, 2, 4, 8, 16 — ровно 5 штук).',
          },
          {
            text: 'Множество set() автоматически защищает от двойного добавления корня d == n // d.',
            isTrue: true,
            reason: 'Да! Поэтому divs = set() — самый надёжный приём для ЕГЭ №25.',
          },
        ],
        explanation: 'Ты полностью готов решить финальную задачу ЕГЭ №25!',
      },
      {
        kind: 'predict',
        id: 'act-7-3-pred',
        title: 'Парные делители числа 36',
        prompt: 'Сколько делителей окажется в множестве divs (не считая 1 и 36)?',
        code: 'n = 36\ndivs = set()\nfor d in range(2, int(n**0.5) + 1):\n    if n % d == 0:\n        divs.add(d)\n        divs.add(n // d)\nprint(len(divs))',
        expectedOutput: '7',
        hint: 'Нетривиальные делители 36: 2, 3, 4, 6, 9, 12, 18.',
        explanation: 'set() не добавит шестёрку дважды, поэтому получится ровно 7 делителей.',
      },
    ],
  },
};
