/**
 * Film Room — results form builder (Google Apps Script)
 *
 * Creates:
 *   1. A Google Form where players paste their Skills Check results and answer a short survey.
 *   2. A linked Google Sheet with:
 *        - "Form Responses 1": raw responses (filled by Google Forms)
 *        - "Scores": each pasted results code split into columns
 *        - "Paired": pre vs post total per player code, the gain, and a paired t-test
 *
 * How to run (about 2 minutes):
 *   1. Sign in to a PERSONAL Google account (a school/work account may only let people
 *      in that organization answer the form).
 *   2. Go to https://script.google.com and click "New project".
 *   3. Delete the sample code, paste this whole file, and click Save.
 *   4. Pick "createResultsForm" in the function menu and click Run.
 *   5. Approve the permissions Google asks for (it needs to create a Form and a Sheet).
 *   6. Open "Execution log": it prints the form link to share and the sheet link.
 *
 * Form layout:
 *   Page 1 (everyone): player code, which check, pasted results, 3 confidence questions.
 *   Page 2 (after-practice check only): practice dose, modes used, UMUX-Lite usability, comments.
 *
 * The pasted results contain the app's one-line code, which the "Scores" sheet splits up:
 *   FR1;player=T7-04;test=pre;form=A;total=9/12;align=6/8;rules=3/4;mastery=0;items=...;secs=251
 */

var MODES = ['Learn', 'Judge', 'Fix', 'Build', 'Sandbox', 'Film Room', 'Plays'];
var CONFIDENCE = [
  'I know where to stand at the serve in every rotation.',
  'I can tell when a lineup is an overlap.',
  'I know when players are allowed to switch spots.',
];

function createResultsForm() {
  var form = FormApp.create('Film Room Skills Check — Results');
  form
    .setDescription(
      'Paste the results from the Film Room Skills Check, then answer a few quick questions. ' +
        'Use the player code from your coach. Please do not type your name anywhere.'
    )
    .setCollectEmail(false)
    .setProgressBar(true)
    .setShowLinkToRespondAgain(false)
    .setConfirmationMessage('Thanks! Your results were sent to your coach.');
  try {
    form.setRequireLogin(false); // Only exists for Google Workspace accounts.
  } catch (e) {
    // Personal accounts never require sign-in, so there is nothing to change.
  }

  // ---------------------------------------------------------------- Page 1: everyone
  form
    .addTextItem()
    .setTitle('Player code')
    .setHelpText('The same code you typed in the app (letters, numbers, dashes).')
    .setRequired(true)
    .setValidation(
      FormApp.createTextValidation()
        .requireTextMatchesPattern('^[A-Za-z0-9-]{1,12}$')
        .setHelpText('Use the code from your coach, like T7-04.')
        .build()
    );

  var whichCheck = form.addMultipleChoiceItem().setTitle('Which check did you just take?').setRequired(true);

  form
    .addParagraphTextItem()
    .setTitle('Paste your results')
    .setHelpText('In the app, tap "Copy results" on the results screen, then paste everything here.')
    .setRequired(true)
    .setValidation(
      FormApp.createParagraphTextValidation()
        .requireTextContainsPattern('FR1;')
        .setHelpText('Paste everything from the app, including the line that starts with "Code: FR1;".')
        .build()
    );

  CONFIDENCE.forEach(function (statement) {
    form.addScaleItem().setTitle(statement).setBounds(1, 5).setLabels('Not sure at all', 'Totally sure').setRequired(true);
  });

  // ---------------------------------------------------------------- Page 2: after practice only
  var practicePage = form
    .addPageBreakItem()
    .setTitle('About your week of practice')
    .setHelpText('A few questions about how you used the app.');

  form
    .addListItem()
    .setTitle('How many days did you use the app this week?')
    .setChoiceValues(['0', '1', '2', '3', '4', '5', '6', '7'])
    .setRequired(true);
  form
    .addMultipleChoiceItem()
    .setTitle('About how long was a usual session?')
    .setChoiceValues(['Less than 5 minutes', '5–10 minutes', '10–15 minutes', 'More than 15 minutes'])
    .setRequired(true);
  form.addCheckboxItem().setTitle('Which parts of the app did you use?').setChoiceValues(MODES).setRequired(true);
  form
    .addMultipleChoiceItem()
    .setTitle('Which part helped you the most?')
    .setChoiceValues(MODES.concat(['Not sure']))
    .setRequired(true);

  // UMUX-Lite (Lewis, Utesch & Maher, 2013), worded for teens.
  form
    .addScaleItem()
    .setTitle('The app had what I needed to learn the overlap rule.')
    .setBounds(1, 7)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);
  form
    .addScaleItem()
    .setTitle('The app was easy to use.')
    .setBounds(1, 7)
    .setLabels('Strongly disagree', 'Strongly agree')
    .setRequired(true);
  form.addParagraphTextItem().setTitle('Was anything confusing? (optional)');

  // Branching happens when page 1 is finished: pre-test players submit, post-test players continue.
  whichCheck.setChoices([
    whichCheck.createChoice('Before practice (pre-test)', FormApp.PageNavigationType.SUBMIT),
    whichCheck.createChoice('After practice (post-test)', practicePage),
  ]);

  // ---------------------------------------------------------------- Linked sheet
  var ss = SpreadsheetApp.create('Film Room Skills Check — Results');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();
  Utilities.sleep(3000);
  ss = SpreadsheetApp.openById(ss.getId()); // reopen so the new responses sheet is visible
  var responses = findResponsesSheet_(ss);
  var src = "'" + responses.getName() + "'";
  buildScoresSheet_(ss, src);
  buildPairedSheet_(ss);
  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getFormUrl() === null && ss.getSheets().length > 1) ss.deleteSheet(blank);

  Logger.log('Share this form link: ' + form.getPublishedUrl());
  Logger.log('Edit the form: ' + form.getEditUrl());
  Logger.log('Results sheet: ' + ss.getUrl());
}

function findResponsesSheet_(ss) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getFormUrl()) return sheets[i];
  }
  throw new Error('Could not find the form responses sheet. Run createResultsForm again.');
}

function buildScoresSheet_(ss, src) {
  writeScoresFormulas_(ss.insertSheet('Scores'), src);
}

function writeScoresFormulas_(sh, src) {
  // Columns in the responses sheet: A Timestamp, B Player code, C Which check, D Pasted results.
  // INDIRECT stops Sheets from shifting the reference down every time the form inserts a new row.
  var ref = function (range) {
    return 'INDIRECT("' + src + '!' + range + '")';
  };
  var col = ref('D2:D');
  var headers = ['Player', 'Test', 'Form', 'Total (of 12)', 'Overlap items (of 8)', 'Timing & rules (of 4)', 'Mastery', 'Items (1 = right)', 'Seconds', 'Submitted'];
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  var field = function (re, numeric) {
    var inner = 'REGEXEXTRACT(' + col + ',"' + re + '")';
    return '=ARRAYFORMULA(IF(' + col + '="",,IFERROR(' + (numeric ? 'VALUE(' + inner + ')' : inner) + ',"?")))';
  };
  sh.getRange('H:H').setNumberFormat('@'); // keep leading zeros in the item string
  sh.getRange('A2').setFormula(field('player=([^;\\s]+)', false));
  sh.getRange('B2').setFormula(field('test=([^;\\s]+)', false));
  sh.getRange('C2').setFormula(field('form=([^;\\s]+)', false));
  sh.getRange('D2').setFormula(field('total=(\\d+)', true));
  sh.getRange('E2').setFormula(field('align=(\\d+)', true));
  sh.getRange('F2').setFormula(field('rules=(\\d+)', true));
  sh.getRange('G2').setFormula(field('mastery=(\\d)', true));
  sh.getRange('H2').setFormula(field('items=([01]+)', false));
  sh.getRange('I2').setFormula(field('secs=(\\d+)', true));
  sh.getRange('J2').setFormula('=ARRAYFORMULA(IF(' + col + '="",,' + ref('A2:A') + '))');
  sh.setFrozenRows(1);
}

function buildPairedSheet_(ss) {
  var sh = ss.insertSheet('Paired');
  var headers = ['Player', 'Pre total', 'Post total', 'Gain', 'Pre timing & rules', 'Post timing & rules'];
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sh.getRange('A2').setFormula('=IFERROR(SORT(UNIQUE(FILTER(Scores!A2:A, Scores!A2:A<>"", Scores!A2:A<>"?"))),)');
  // If a player submits the same check twice, the latest submission counts.
  var latest = function (valueCol, test) {
    return (
      '=MAP(A2:A, LAMBDA(p, IF(p="",, IFERROR(INDEX(SORT(FILTER({Scores!' + valueCol + '2:' + valueCol +
      ', Scores!J2:J}, Scores!A2:A=p, Scores!B2:B="' + test + '"), 2, FALSE), 1, 1), ""))))'
    );
  };
  sh.getRange('B2').setFormula(latest('D', 'pre'));
  sh.getRange('C2').setFormula(latest('D', 'post'));
  sh.getRange('D2').setFormula('=MAP(B2:B, C2:C, LAMBDA(a, b, IF(OR(a="", b=""),, b - a)))');
  sh.getRange('E2').setFormula(latest('F', 'pre'));
  sh.getRange('F2').setFormula(latest('F', 'post'));

  sh.getRange('H1').setValue('Summary').setFontWeight('bold');
  sh.getRange('H2:H6').setValues([['Players with both checks'], ['Mean pre total'], ['Mean post total'], ['Mean gain'], ['Paired t-test p (2-tailed)']]);
  sh.getRange('I2').setFormula('=COUNT(D2:D)');
  sh.getRange('I3').setFormula('=IFERROR(AVERAGE(FILTER(B2:B, ISNUMBER(D2:D))), "need data")');
  sh.getRange('I4').setFormula('=IFERROR(AVERAGE(FILTER(C2:C, ISNUMBER(D2:D))), "need data")');
  sh.getRange('I5').setFormula('=IFERROR(AVERAGE(FILTER(D2:D, ISNUMBER(D2:D))), "need data")');
  sh.getRange('I6').setFormula('=IFERROR(T.TEST(FILTER(B2:B, ISNUMBER(D2:D)), FILTER(C2:C, ISNUMBER(D2:D)), 2, 1), "need 2+ players")');
  sh.setFrozenRows(1);
}
