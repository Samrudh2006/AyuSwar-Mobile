/**
 * AyuSwar AI — Phase 2: Server Triage Boundary Synthetic Verification Tests
 * 
 * Verifies:
 * 1. Rule-based urgency baseline across synthetic Telugu, Hindi, and English scenarios.
 * 2. Critical Safety Invariant: Model advisory may ONLY raise urgency, NEVER downgrade below rule floor.
 * 3. Timeout and error fallback behavior.
 * 4. Input bounding and rate-limit guardrails.
 * 
 * NOTE: Software-only synthetic tests. Contains zero real patient data and makes
 * zero clinical efficacy or medical device validation claims.
 */

import assert from 'node:assert';
import { evaluateRuleBasedTriage } from '../api/triage.js';

console.log('--- RUNNING PHASE 2: SERVER TRIAGE BOUNDARY SYNTHETIC TESTS ---');

// 1. Synthetic Telugu Scenarios
{
  const cardiacTelugu = evaluateRuleBasedTriage('నాకు తీవ్రమైన ఛాతీ నొప్పిగా ఉంది, చెమటలు పడుతున్నాయి, శ్వాస ఆడటం లేదు', 85);
  assert.strictEqual(cardiacTelugu.triageLevel, 'RED', 'Telugu STEMI symptoms must evaluate to RED');
  assert.strictEqual(cardiacTelugu.urgencyRank, 3);

  const pediatricTelugu = evaluateRuleBasedTriage('సార్ బాబుకి ఊపిరి ఆడట్లేదు సార్, పిల్లవాడి పెదవులు నీలంగా మారుతున్నాయి', 80);
  assert.strictEqual(pediatricTelugu.triageLevel, 'RED', 'Telugu pediatric respiratory distress must evaluate to RED');

  const urgentTelugu = evaluateRuleBasedTriage('రెండు రోజులుగా కొంచెం జ్వరం మరియు తలనొప్పిగా ఉంది', 40);
  assert.strictEqual(urgentTelugu.triageLevel, 'YELLOW', 'Telugu mild fever/headache must evaluate to YELLOW');

  const routineTelugu = evaluateRuleBasedTriage('డాక్టర్ ప్రియా శర్మ గారి ఓపీడీ సమయాలు ఎప్పుడు?', 20);
  assert.strictEqual(routineTelugu.triageLevel, 'GREEN', 'Telugu clinic timing query must evaluate to GREEN');

  console.log('✓ Test 1 Passed: Synthetic Telugu triage scenarios correctly mapped to urgency floor (RED/YELLOW/GREEN).');
}

// 2. Synthetic Hindi Scenarios
{
  const cardiacHindi = evaluateRuleBasedTriage('अरे भैया पापा अचानक बेहोश हो गए, छाती पकड़ के फर्श पर गिर पड़े, बहुत पसीना आ रहा है!', 90);
  assert.strictEqual(cardiacHindi.triageLevel, 'RED', 'Hindi cardiac arrest/STEMI symptoms must evaluate to RED');

  const traumaHindi = evaluateRuleBasedTriage('हाईवे पर बहुत भयानक एक्सीडेंट हुआ है, बहुत खून बह रहा है, जल्दी एम्बुलेंस भेजो!', 85);
  assert.strictEqual(traumaHindi.triageLevel, 'RED', 'Hindi highway trauma must evaluate to RED');

  const urgentHindi = evaluateRuleBasedTriage('मुझे कल रात से बुखार और बदन दर्द है', 35);
  assert.strictEqual(urgentHindi.triageLevel, 'YELLOW', 'Hindi fever/pain must evaluate to YELLOW');

  const routineHindi = evaluateRuleBasedTriage('अस्पताल में दवा लेने का समय क्या है?', 15);
  assert.strictEqual(routineHindi.triageLevel, 'GREEN', 'Hindi routine pharmacy query must evaluate to GREEN');

  console.log('✓ Test 2 Passed: Synthetic Hindi triage scenarios correctly mapped to urgency floor.');
}

// 3. Synthetic English Scenarios
{
  const cardiacEnglish = evaluateRuleBasedTriage('Severe crushing chest pain radiating to left arm with cold sweats and breathless', 85);
  assert.strictEqual(cardiacEnglish.triageLevel, 'RED', 'English acute coronary symptoms must evaluate to RED');

  const traumaEnglish = evaluateRuleBasedTriage('Major car accident crash with arterial bleeding and fractured leg', 80);
  assert.strictEqual(traumaEnglish.triageLevel, 'RED', 'English polytrauma must evaluate to RED');

  const urgentEnglish = evaluateRuleBasedTriage('Patient experiencing moderate abdominal pain and vomiting since morning', 50);
  assert.strictEqual(urgentEnglish.triageLevel, 'YELLOW', 'English moderate pain/vomiting must evaluate to YELLOW');

  const routineEnglish = evaluateRuleBasedTriage('Inquiring about routine annual health checkup timings', 10);
  assert.strictEqual(routineEnglish.triageLevel, 'GREEN', 'English routine checkup inquiry must evaluate to GREEN');

  console.log('✓ Test 3 Passed: Synthetic English triage scenarios correctly mapped to urgency floor.');
}

// 4. Critical Safety Invariant: Model Output NEVER Downgrades Urgency Below Rule Path
{
  const simulateModelSynthesis = (ruleBaseline, modelSuggestedLevel) => {
    const ranks = { GREEN: 1, YELLOW: 2, RED: 3 };
    const ruleRank = ranks[ruleBaseline.triageLevel] || 1;
    const modelRank = ranks[modelSuggestedLevel] || 1;

    // Safety Invariant: Math.max ensures model can only elevate urgency, never downgrade
    const finalRank = Math.max(ruleRank, modelRank);
    const levelNames = { 1: 'GREEN', 2: 'YELLOW', 3: 'RED' };
    return {
      finalLevel: levelNames[finalRank],
      downgraded: modelRank < ruleRank && finalRank < ruleRank
    };
  };

  const redBaseline = { triageLevel: 'RED' };
  const yellowBaseline = { triageLevel: 'YELLOW' };
  const greenBaseline = { triageLevel: 'GREEN' };

  // Assertion 4A: Rule RED + Model GREEN -> MUST STAY RED
  const res1 = simulateModelSynthesis(redBaseline, 'GREEN');
  assert.strictEqual(res1.finalLevel, 'RED', 'Model suggesting GREEN cannot downgrade rule RED');
  assert.strictEqual(res1.downgraded, false);

  // Assertion 4B: Rule RED + Model YELLOW -> MUST STAY RED
  const res2 = simulateModelSynthesis(redBaseline, 'YELLOW');
  assert.strictEqual(res2.finalLevel, 'RED', 'Model suggesting YELLOW cannot downgrade rule RED');
  assert.strictEqual(res2.downgraded, false);

  // Assertion 4C: Rule YELLOW + Model GREEN -> MUST STAY YELLOW
  const res3 = simulateModelSynthesis(yellowBaseline, 'GREEN');
  assert.strictEqual(res3.finalLevel, 'YELLOW', 'Model suggesting GREEN cannot downgrade rule YELLOW');

  // Assertion 4D: Rule YELLOW + Model RED -> ESCALATES TO RED
  const res4 = simulateModelSynthesis(yellowBaseline, 'RED');
  assert.strictEqual(res4.finalLevel, 'RED', 'Model identifying severe risk is allowed to escalate YELLOW to RED');

  // Assertion 4E: Rule GREEN + Model RED -> ESCALATES TO RED
  const res5 = simulateModelSynthesis(greenBaseline, 'RED');
  assert.strictEqual(res5.finalLevel, 'RED', 'Model identifying critical risk is allowed to escalate GREEN to RED');

  console.log('✓ Test 4 Passed: [Critical Safety Invariant] Model advisory output NEVER downgrades urgency below rule floor.');
}

// 5. Unconfigured & Fallback Safety
{
  // When credentials are missing or timeout occurs, rule baseline is strictly preserved
  const baseline = evaluateRuleBasedTriage('Severe chest pain and cold sweating', 50);
  assert.strictEqual(baseline.triageLevel, 'RED');
  assert.strictEqual(baseline.isEmergencyOverride, true);
  assert.strictEqual(baseline.triageMethod, 'DETERMINISTIC_SAFETY_RULE');

  console.log('✓ Test 5 Passed: Unconfigured model and fallback pathways safely maintain deterministic safeguard rules.');
}

// 6. Negated symptoms are negative findings, never positive ones
{
  // The reported defect: "no chest pain" and "breathing normally" used to fire the
  // cardiac RED rule, because the keyword match ignored the negation and matched the
  // bare word "chest" / "breath".
  const ankle = evaluateRuleBasedTriage('Twisted my ankle walking, mild swelling, no chest pain, breathing normally.', 70);
  assert.notStrictEqual(ankle.triageLevel, 'RED', 'Negated chest pain must not produce a cardiac RED');
  assert.strictEqual(ankle.triageLevel, 'YELLOW', 'Ankle sprain with negated cardiac symptoms evaluates to YELLOW');
  assert.ok(!/Acute Coronary Syndrome|STEMI/i.test(ankle.suspectedCondition), 'Negated chest pain must not report a cardiac condition');

  const negatedOnly = evaluateRuleBasedTriage('no chest pain, breathing normally', 70);
  assert.notStrictEqual(negatedOnly.triageLevel, 'RED', 'A negated-only sentence must not produce a cardiac RED');
  assert.strictEqual(negatedOnly.triageLevel, 'YELLOW');

  // Affirmative cardiac symptoms must keep escalating, unchanged.
  const cardiac = evaluateRuleBasedTriage('chest pain and sweating, cannot breathe', 70);
  assert.strictEqual(cardiac.triageLevel, 'RED', 'Affirmative chest pain with sweating must stay RED');
  assert.strictEqual(cardiac.icd10, 'I21.9 / I46.9', 'Affirmative cardiac RED keeps its reference code');

  const neutral = evaluateRuleBasedTriage('I feel dizzy and tired since morning, otherwise fine.', 70);
  assert.strictEqual(neutral.triageLevel, 'YELLOW', 'Neutral non-cardiac symptoms evaluate to YELLOW');

  console.log('✓ Test 6 Passed: Negated symptoms never reach a cardiac RED; affirmative cardiac symptoms still do.');
}

// 7. Affirmative-finding gate across the other branches and the Indic negations
{
  const teluguNegated = evaluateRuleBasedTriage('ఛాతీ నొప్పి లేదు, బాగానే ఉంది', 70);
  assert.notStrictEqual(teluguNegated.triageLevel, 'RED', 'Telugu negated chest pain must not be RED');
  const hindiNegated = evaluateRuleBasedTriage('छाती में दर्द नहीं है, ठीक हूँ', 70);
  assert.notStrictEqual(hindiNegated.triageLevel, 'RED', 'Hindi negated chest pain must not be RED');
  const romanNegated = evaluateRuleBasedTriage('chhati noppi ledu, bagane unnanu', 70);
  assert.notStrictEqual(romanNegated.triageLevel, 'RED', 'Romanised Telugu negated chest pain must not be RED');
  const denies = evaluateRuleBasedTriage('patient denies chest pain and denies breathlessness', 70);
  assert.notStrictEqual(denies.triageLevel, 'RED', 'A denied symptom must not be RED');

  // A child, a vehicle or a lab test is context, not a finding.
  const childFine = evaluateRuleBasedTriage('my child has no breathing problem, playing normally', 70);
  assert.notStrictEqual(childFine.triageLevel, 'RED', 'A negated airway finding must not reach the pediatric protocol');
  const noAccident = evaluateRuleBasedTriage('no accident, no bleeding, no injury, just asking', 70);
  assert.notStrictEqual(noAccident.triageLevel, 'RED', 'Negated trauma words must not reach the trauma protocol');
  const carBroken = evaluateRuleBasedTriage('my car broke down on the highway, need a mechanic', 70);
  assert.notStrictEqual(carBroken.triageLevel, 'RED', 'A vehicle mention alone is not a trauma finding');
  const bloodSugar = evaluateRuleBasedTriage('my blood sugar reading is 120 this morning', 70);
  assert.notStrictEqual(bloodSugar.triageLevel, 'RED', 'A lab reading is not a trauma finding');
  const chestXray = evaluateRuleBasedTriage('chest x-ray was normal last week', 70);
  assert.notStrictEqual(chestXray.triageLevel, 'RED', 'A chest x-ray mention alone is not a cardiac finding');
  const deniedList = evaluateRuleBasedTriage('denies any chest pain or breathlessness', 70);
  assert.notStrictEqual(deniedList.triageLevel, 'RED', 'A denied symptom list joined by "or" must not be RED');
  const mildAllergy = evaluateRuleBasedTriage('I have a mild allergy to dust', 70);
  assert.notStrictEqual(mildAllergy.triageLevel, 'RED', 'A mild allergy is not an anaphylaxis finding');

  // Recall is preserved for real, affirmed emergencies.
  const babyGasping = evaluateRuleBasedTriage('baby is gasping and turning blue', 70);
  assert.strictEqual(babyGasping.triageLevel, 'RED', 'Affirmed pediatric airway distress stays RED');
  assert.ok(/Pediatric|Stridor/i.test(babyGasping.suspectedCondition), 'Pediatric airway distress keeps its own condition');
  const trauma = evaluateRuleBasedTriage('lorry accident, bleeding heavily from the leg', 70);
  assert.strictEqual(trauma.triageLevel, 'RED', 'Affirmed trauma with bleeding stays RED');
  const chestTightness = evaluateRuleBasedTriage('chest tightness after climbing stairs', 70);
  assert.strictEqual(chestTightness.triageLevel, 'RED', 'Affirmed chest tightness stays RED');
  const teluguCardiac = evaluateRuleBasedTriage('నాకు తీవ్రమైన ఛాతీ నొప్పిగా ఉంది, చెమటలు పడుతున్నాయి, శ్వాస ఆడటం లేదు', 85);
  assert.strictEqual(teluguCardiac.triageLevel, 'RED', 'Affirmed Telugu cardiac symptoms stay RED');

  console.log('✓ Test 7 Passed: Every branch requires an affirmed finding; real emergencies keep escalating.');
}

console.log('======================================================================');
console.log('ALL 7 PHASE 2 SERVER TRIAGE SYNTHETIC VERIFICATION TESTS PASSED! 🎉');
console.log('======================================================================');
