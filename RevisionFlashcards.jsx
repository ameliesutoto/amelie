import { useState, useEffect, useCallback, useRef } from "react";
import {
  Plus, Play, Zap, Pencil, Trash2, X, ChevronLeft, ChevronDown,
  Download, Upload, BookOpen, Check, Clock, Layers, RotateCcw,
  Calculator, BookText, Landmark, Dna, FlaskConical, Atom,
  Globe, BookMarked, Users, Laptop, Folder, ListChecks, PackagePlus, Microscope, Flame, BarChart3, TrendingUp, TrendingDown, Mic, Volume2, Lightbulb, Sun, Moon, Palette, Settings
} from "lucide-react";

/* ----------------------------------------------------------------
   Revision — spaced-repetition flashcards
   Structure: Subject -> (filter by school Year group) -> Deck -> Cards
   Cards return right before you'd forget them (SM-2). Saves automatically.
------------------------------------------------------------------ */

const STORE_KEY = "revision-app-data-v1";
const DAY = 24 * 60 * 60 * 1000;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
// relative luminance of a #rrggbb colour, and a readable ink colour to sit on top of it
const hexLum = (hex) => {
  const h = (hex || "").replace("#", "");
  if (h.length !== 6) return 1;
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const inkFor = (hex) => (hexLum(hex) > 0.55 ? "#20263f" : "#ffffff");
const shade = (hex, amt) => {
  const h = (hex || "").replace("#", "");
  if (h.length !== 6) return hex;
  const t = amt > 0 ? 255 : 0, a = Math.abs(amt);
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16);
    return Math.round(v + (t - v) * a).toString(16).padStart(2, "0");
  });
  return "#" + ch.join("");
};
const FONT_OPTIONS = [
  { id: "lexend", label: "Lexend", stack: "'Lexend',system-ui,sans-serif" },
  { id: "nunito", label: "Nunito", stack: "'Nunito',system-ui,sans-serif" },
  { id: "poppins", label: "Poppins", stack: "'Poppins',system-ui,sans-serif" },
  { id: "quicksand", label: "Quicksand", stack: "'Quicksand',system-ui,sans-serif" },
  { id: "baloo", label: "Baloo 2", stack: "'Baloo 2',system-ui,sans-serif" },
  { id: "system", label: "System", stack: "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" },
];
const fontStack = (id) => (FONT_OPTIONS.find((f) => f.id === id) || FONT_OPTIONS[0]).stack;

const SUBJECTS = [
  { key: "maths",       name: "Maths",               color: "#5e8bef", Icon: Calculator },
  { key: "english",     name: "English",             color: "#ec6a6a", Icon: BookText },
  { key: "history",     name: "History",             color: "#dca63c", Icon: Landmark },
  { key: "biology",     name: "Biology",             color: "#57c08a", Icon: Dna },
  { key: "chemistry",   name: "Chemistry",           color: "#3fb6cf", Icon: FlaskConical },
  { key: "physics",     name: "Physics",             color: "#9b7cf0", Icon: Atom },
  { key: "geography",   name: "Geography",           color: "#35b39a", Icon: Globe },
  { key: "re",          name: "Religious Education", color: "#c76fd0", Icon: BookMarked },
  { key: "citizenship", name: "Citizenship",         color: "#ef8f4c", Icon: Users },
  { key: "it",          name: "IT",                  color: "#8fb04a", Icon: Laptop },
];
const OTHER = { key: "other", name: "Other", color: "#8892b8", Icon: Folder };
const SCIENCE = { key: "science", name: "Science", color: "#4fb06a", Icon: Microscope }; // primary: combined science
const subjectByKey = (k) => [...SUBJECTS, SCIENCE].find((s) => s.key === k) || OTHER;

// UK academic years mapped to age, grouped by key stage
const YEARS = [
  { key: "reception", name: "Reception", short: "R",   age: "4–5",   stage: "Early Years" },
  { key: "y1",  name: "Year 1",  short: "Y1",  age: "5–6",   stage: "KS1" },
  { key: "y2",  name: "Year 2",  short: "Y2",  age: "6–7",   stage: "KS1" },
  { key: "y3",  name: "Year 3",  short: "Y3",  age: "7–8",   stage: "KS2" },
  { key: "y4",  name: "Year 4",  short: "Y4",  age: "8–9",   stage: "KS2" },
  { key: "y5",  name: "Year 5",  short: "Y5",  age: "9–10",  stage: "KS2" },
  { key: "y6",  name: "Year 6",  short: "Y6",  age: "10–11", stage: "KS2" },
  { key: "y7",  name: "Year 7",  short: "Y7",  age: "11–12", stage: "KS3" },
  { key: "y8",  name: "Year 8",  short: "Y8",  age: "12–13", stage: "KS3" },
  { key: "y9",  name: "Year 9",  short: "Y9",  age: "13–14", stage: "KS3" },
  { key: "y10", name: "Year 10", short: "Y10", age: "14–15", stage: "KS4 · GCSE" },
  { key: "y11", name: "Year 11", short: "Y11", age: "15–16", stage: "KS4 · GCSE" },
  { key: "y12", name: "Year 12", short: "Y12", age: "16–17", stage: "KS5 · A-Level" },
  { key: "y13", name: "Year 13", short: "Y13", age: "17–18", stage: "KS5 · A-Level" },
];
const yearByKey = (k) => YEARS.find((y) => y.key === k);

const STARTER = [
  { subject:"english", year:"reception", name:"Missing letter: short words", kind:"letter", cards:[["b_t","a e i u","z x"],["c_t","a o u","e i"],["_gg","e","a o u"],["b_x","o","a e u"],["p_t","a e i o u","z"]] },
  { subject:"english", year:"y1", name:"Missing letter: find them all", kind:"letter", cards:[["d_g","i o u","e a"],["j_m","a","e i o"],["b_s","u","a e o"],["t_p","a i o","e u"],["b_g","a e i o u","z y"]] },
  { subject:"english", year:"y2", name:"Missing letter: how many fit?", kind:"letter", cards:[["f_n","a i u","o y"],["_nk","i","a o u"],["y_s","e","i o u"],["s_n","i o u","a e"],["w_b","e","a i o"]] },
  { subject:"english", year:"reception", name:"Say a word for each letter", kind:"say", cards:[["s","sun"],["a","apple"],["t","top"],["p","pot"],["i","ink"],["n","net"]] },
  { subject:"english", year:"reception", name:"Listen and find the letter", kind:"hear", cards:[["s","sun","a t m"],["a","apple","s p t"],["t","top","n i s"],["p","pot","m a t"],["i","ink","s o e"],["n","net","a t p"]] },
  { subject:"english", year:"y1", name:"Say a word for each letter", kind:"say", cards:[["m","mug"],["d","dig"],["g","gate"],["o","orange"],["c","cup"],["k","kite"]] },
  { subject:"english", year:"y1", name:"Listen and find the letter", kind:"hear", cards:[["m","mug","s a t"],["d","dig","b p g"],["g","gate","c k d"],["o","orange","a e u"],["c","cup","s k t"],["k","kite","c g t"]] },
  { subject:"maths", year:"reception", name:"Counting & shapes", cards:[["How many fingers on one hand?","5"],["What shape has 3 sides?","A triangle"],["Which is more: 2 or 5?","5"],["What comes after 7?","8"]] },
  { subject:"maths", year:"y1", name:"Numbers to 20", cards:[["What is 6 + 3?","9"],["What is 10 + 5?","15"],["What is 1 less than 12?","11"],["Count in 2s: 2, 4, 6, then?","8"]] },
  { subject:"maths", year:"y2", name:"Adding & subtracting", cards:[["What is 7 + 5?","12"],["What is 14 - 6?","8"],["What is double 8?","16"],["How many tens in 40?","4"]] },
  { subject:"maths", year:"y3", name:"Multiplication & division", cards:[["What is 4 x 3?","12"],["What is 8 x 2?","16"],["What is 20 divided by 5?","4"],["What is 3 x 5?","15"]] },
  { subject:"maths", year:"y4", name:"Times tables & fractions", cards:[["What is 7 x 8?","56"],["What is 9 x 6?","54"],["What is half of 20?","10"],["What is 6 x 7?","42"]] },
  { subject:"maths", year:"y5", name:"Decimals & fractions", cards:[["What is 3/4 of 12?","9"],["Write 1/2 as a decimal.","0.5"],["What is 0.1 + 0.2?","0.3"],["Round 4.7 to the nearest whole number.","5"]] },
  { subject:"maths", year:"y6", name:"Fractions, decimals & percentages", cards:[["What is 25% of 80?","20"],["What is 1/2 + 1/4?","3/4"],["Write 0.25 as a percentage.","25%"],["What is 3/5 as a percentage?","60%"]] },
  { subject:"maths", year:"y7", name:"KS3: negatives & basic algebra", cards:[["What is -3 + 8?","5"],["Simplify: 4a + 2a","6a"],["What is the value of 2 cubed?","8"],["What is 15% of 200?","30"]] },
  { subject:"maths", year:"y8", name:"KS3: algebra & ratio", cards:[["Simplify: 3x + 5x","8x"],["Solve: x + 5 = 12","x = 7"],["Expand: 2(x + 3)","2x + 6"],["Simplify the ratio 4:8","1:2"]] },
  { subject:"maths", year:"y9", name:"KS3: equations & indices", cards:[["Solve: 2x = 10","x = 5"],["What is 5 squared?","25"],["What is the square root of 81?","9"],["Expand: 3(2x - 1)","6x - 3"]] },
  { subject:"maths", year:"y10", name:"GCSE: number & algebra (AQA 8300)", cards:[["Solve: x squared = 49","x = 7 or x = -7"],["Factorise: x^2 + 5x + 6","(x + 2)(x + 3)"],["Gradient of y = 3x + 2?","3"],["Write 0.000042 in standard form.","4.2 x 10^-5"]] },
  { subject:"maths", year:"y11", name:"GCSE: geometry & trigonometry (AQA 8300)", cards:[["State Pythagoras' theorem.","a^2 + b^2 = c^2"],["Area of a circle formula?","pi x r^2"],["In SOHCAHTOA, what is SOH?","sin = opposite / hypotenuse"],["Sum of interior angles of a triangle?","180 degrees"]] },
  { subject:"maths", year:"y12", name:"A-level: differentiation", cards:[["Differentiate y = x^3","dy/dx = 3x^2"],["Differentiate y = x^2","dy/dx = 2x"],["Derivative of sin(x)?","cos(x)"],["Derivative of a constant?","0"]] },
  { subject:"maths", year:"y13", name:"A-level: integration", cards:[["Integrate 2x dx","x^2 + c"],["Integrate 3x^2 dx","x^3 + c"],["What does the integral of a curve represent?","The area under the curve"],["Integrate 1 dx","x + c"]] },
  { subject:"english", year:"reception", name:"Sounds & letters", cards:[["What sound does 's' make?","The 'sss' sound, as in 'sun'"],["What letter does 'ball' start with?","b"],["Which word rhymes with 'hat'?","cat (or bat, mat)"],["How many letters in the word 'dog'?","3"]] },
  { subject:"english", year:"y1", name:"Phonics & first words", cards:[["What sound does 'sh' make?","The 'sh' sound, as in 'ship'"],["Opposite of 'big'?","small"],["Plural of 'dog'?","dogs"],["How many syllables in 'elephant'?","3"]] },
  { subject:"english", year:"y2", name:"Sentences & spelling", cards:[["What ends a sentence?","A full stop"],["What do we start a sentence with?","A capital letter"],["Opposite of 'hot'?","cold"],["Add 'ing' to 'jump'.","jumping"]] },
  { subject:"english", year:"y3", name:"Grammar: word classes", cards:[["What is a noun?","A naming word (person, place or thing)"],["What is a verb?","A doing or action word"],["What is an adjective?","A word that describes a noun"],["What punctuation ends a question?","A question mark"]] },
  { subject:"english", year:"y4", name:"Grammar: adverbs & tenses", cards:[["What is an adverb?","A word describing a verb (often how something is done)"],["Past tense of 'run'?","ran"],["What is a conjunction? Give one.","A joining word, e.g. and, but, because"],["What is a preposition? Give one.","A position word, e.g. under, on, behind"]] },
  { subject:"english", year:"y5", name:"Grammar & punctuation", cards:[["What is a synonym?","A word meaning the same as another"],["What is an antonym?","A word meaning the opposite"],["What do speech marks show?","The exact words someone says"],["What is a relative clause?","A clause adding detail, often starting with who/which/that"]] },
  { subject:"english", year:"y6", name:"SPaG", cards:[["What is a subordinate clause?","A clause adding detail that can't stand alone"],["What is a fronted adverbial?","A phrase starting a sentence, followed by a comma"],["Name two uses of an apostrophe.","Contractions and possession"],["What is a modal verb? Give one.","A verb showing possibility, e.g. could, must, will"]] },
  { subject:"english", year:"y7", name:"KS3: figurative language", cards:[["What is a simile?","A comparison using 'like' or 'as'"],["What is a metaphor?","Describing something as if it is something else"],["What is alliteration?","Repeating the same sound at the start of nearby words"],["What is personification?","Giving human qualities to non-human things"]] },
  { subject:"english", year:"y8", name:"KS3: language techniques", cards:[["What is onomatopoeia?","A word that imitates a sound (bang, buzz)"],["What is hyperbole?","Deliberate exaggeration for effect"],["What is a rhetorical question?","A question asked for effect, not an answer"],["What is imagery?","Language that creates a picture in the reader's mind"]] },
  { subject:"english", year:"y9", name:"KS3: analysis skills", cards:[["What is tone?","The writer's attitude conveyed through language"],["What is a semantic field?","A group of words linked by meaning or theme"],["What does 'connotation' mean?","The ideas or feelings a word suggests"],["What is a motif?","A recurring image or idea"]] },
  { subject:"english", year:"y10", name:"GCSE Language: analysis (AQA 8700)", cards:[["Difference between a simile and a metaphor?","Simile uses 'like/as'; a metaphor states one is another"],["What is a discourse marker? Give one.","A linking word/phrase, e.g. however, firstly"],["What is an inference?","Meaning that is implied, not stated directly"],["What is register?","How formal or informal language is"]] },
  { subject:"english", year:"y11", name:"GCSE Literature: key terms (AQA 8702)", cards:[["Who wrote 'Macbeth'?","William Shakespeare"],["What is dramatic irony?","When the audience knows something a character does not"],["What is a soliloquy?","A character speaking their thoughts alone on stage"],["What is pathetic fallacy?","When weather or nature reflects mood"]] },
  { subject:"english", year:"y12", name:"A-level: prose & poetry", cards:[["What is an unreliable narrator?","A narrator whose account can't be fully trusted"],["What is enjambment?","When a sentence runs over the end of a line of poetry"],["What is foreshadowing?","Hints early in a text about what will happen later"],["What is juxtaposition?","Placing two things together to highlight contrast"]] },
  { subject:"english", year:"y13", name:"A-level: criticism & context", cards:[["Protagonist vs antagonist?","Protagonist is the main character; antagonist opposes them"],["What is an allegory?","A story with a hidden moral or political meaning"],["What is the literary 'canon'?","The works regarded as most important or influential"],["What is intertextuality?","When one text references or echoes another"]] },
  { subject:"science", year:"reception", name:"Living things around us", cards:[["Name a farm animal.","Cow, sheep, pig or chicken"],["What do plants need to grow?","Water, light and air"],["How many legs does a spider have?","8"],["What do we call a baby dog?","A puppy"]] },
  { subject:"science", year:"y1", name:"Animals & my body", cards:[["Name a body part you hear with.","Ears"],["What do we call animals that eat only plants?","Herbivores"],["Which sense do you use with your nose?","Smell"],["Is a fish a mammal?","No, it is a fish"]] },
  { subject:"science", year:"y2", name:"Living & growing", cards:[["What do all living things need to survive?","Food, water and air"],["What do we call a baby frog?","A tadpole"],["Where do plants get their energy from?","The Sun"],["How do animals differ from plants?","Animals move and eat food; plants make their own food"]] },
  { subject:"science", year:"y3", name:"Plants & skeletons", cards:[["What part of a plant takes in water?","The roots"],["What is the framework of bones called?","The skeleton"],["Which part of a plant makes seeds?","The flower"],["What do leaves use to make food?","Sunlight"]] },
  { subject:"science", year:"y4", name:"Digestion & habitats", cards:[["What is a habitat?","The natural home of an animal or plant"],["Name one part of the digestive system.","Stomach (or mouth, intestines)"],["What is a food chain?","A diagram showing what eats what"],["What do we call animals that eat other animals?","Carnivores"]] },
  { subject:"science", year:"y5", name:"Life cycles", cards:[["What is a life cycle?","The stages of life from birth to reproduction"],["Caterpillar to butterfly is called?","Metamorphosis"],["How do most plants make new plants?","By producing seeds"],["What is a mammal?","An animal with fur that feeds young on milk"]] },
  { subject:"science", year:"y6", name:"Body systems", cards:[["Which organ pumps blood?","The heart"],["What do the lungs do?","Take in oxygen and remove carbon dioxide"],["What carries blood around the body?","Blood vessels (arteries and veins)"],["What is the job of the brain?","Controls the body and processes information"]] },
  { subject:"biology", year:"y7", name:"KS3: cells", cards:[["What is the basic unit of life?","The cell"],["Which plant cell part captures light?","The chloroplast"],["What controls the cell?","The nucleus"],["What gas do we breathe in to survive?","Oxygen"]] },
  { subject:"biology", year:"y8", name:"KS3: nutrition & systems", cards:[["What is a balanced diet?","Eating the right variety and amount of food groups"],["Which system breaks down food?","The digestive system"],["What is the role of red blood cells?","To carry oxygen"],["Which nutrient is needed for growth and repair?","Protein"]] },
  { subject:"biology", year:"y9", name:"KS3: photosynthesis & respiration", cards:[["Word equation for photosynthesis?","Carbon dioxide + water -> glucose + oxygen"],["What is respiration?","Releasing energy from glucose in cells"],["What is diffusion?","Movement of particles from high to low concentration"],["Where does photosynthesis happen?","In the chloroplasts"]] },
  { subject:"biology", year:"y10", name:"GCSE: cell biology & organisation (AQA 8461)", cards:[["Two main cell types?","Prokaryotic and eukaryotic"],["What is an enzyme?","A biological catalyst that speeds up reactions"],["What is osmosis?","Diffusion of water across a partially permeable membrane"],["Function of a ribosome?","Protein synthesis"]] },
  { subject:"biology", year:"y11", name:"GCSE: bioenergetics & inheritance (AQA 8461)", cards:[["What molecule carries genetic information?","DNA"],["What is homeostasis?","Maintaining a stable internal environment"],["Word equation for aerobic respiration?","Glucose + oxygen -> carbon dioxide + water"],["Female human sex chromosomes?","XX (male is XY)"]] },
  { subject:"biology", year:"y12", name:"A-level: biological molecules (AQA 7402)", cards:[["What bond joins amino acids?","A peptide bond"],["Monomer of starch and glycogen?","Glucose (alpha-glucose)"],["What is ATP?","The main energy currency of the cell"],["Function of mitochondria?","Site of aerobic respiration"]] },
  { subject:"biology", year:"y13", name:"A-level: genetics & ecology (AQA 7402)", cards:[["What is the role of mRNA?","Carries the code from DNA to ribosomes"],["What is natural selection?","Survival and reproduction of the best-adapted organisms"],["What is a gene?","A section of DNA coding for a protein"],["What is biodiversity?","The variety of living organisms in an area"]] },
  { subject:"science", year:"reception", name:"Materials around us", cards:[["What is ice made of?","Frozen water"],["Name something made of wood.","Table, chair or pencil"],["Is glass hard or soft?","Hard"],["What happens to ice when it gets warm?","It melts into water"]] },
  { subject:"science", year:"y1", name:"Everyday materials", cards:[["Name a see-through material.","Glass (or clear plastic)"],["Is metal usually hard or soft?","Hard"],["What are most windows made from?","Glass"],["Name a waterproof material.","Plastic (or rubber)"]] },
  { subject:"science", year:"y2", name:"Materials & their uses", cards:[["Why are raincoats made of plastic?","It is waterproof"],["Name a material that bends easily.","Rubber (or plastic)"],["Is wood natural or man-made?","Natural"],["What material is stretchy?","Elastic/rubber"]] },
  { subject:"science", year:"y3", name:"States of matter (intro)", cards:[["Name the three states of matter.","Solid, liquid, gas"],["What is water as a gas called?","Water vapour (steam)"],["What happens when you heat a solid enough?","It melts into a liquid"],["Is air a solid, liquid or gas?","Gas"]] },
  { subject:"science", year:"y4", name:"Changing states", cards:[["What is evaporation?","A liquid turning into a gas"],["What is condensation?","A gas turning into a liquid"],["At what temperature does water freeze?","0 degrees C"],["At what temperature does water boil?","100 degrees C"]] },
  { subject:"science", year:"y5", name:"Materials & changes", cards:[["What is a reversible change? Example?","One that can be undone, e.g. melting ice"],["What is an irreversible change? Example?","One that can't be undone, e.g. burning wood"],["What is dissolving?","A solid mixing into a liquid to form a solution"],["How can you separate sand from water?","Filtering"]] },
  { subject:"science", year:"y6", name:"Separating mixtures", cards:[["How can you separate salt from water?","Evaporation"],["What is a mixture?","Substances mixed but not chemically joined"],["What tool separates solids by size?","A sieve"],["What is a solution?","A solid fully dissolved in a liquid"]] },
  { subject:"chemistry", year:"y7", name:"KS3: particles & matter", cards:[["What is an element?","A substance made of only one type of atom"],["What is a compound?","Two or more elements chemically joined"],["What happens to particles when a solid melts?","They gain energy and move more freely"],["Name the three states of matter.","Solid, liquid, gas"]] },
  { subject:"chemistry", year:"y8", name:"KS3: atoms & the periodic table", cards:[["Three subatomic particles?","Protons, neutrons, electrons"],["Where is most of an atom's mass?","In the nucleus"],["What is the periodic table?","A table of all the chemical elements"],["What is a chemical reaction?","A change that forms new substances"]] },
  { subject:"chemistry", year:"y9", name:"KS3: reactions & acids", cards:[["What colour is universal indicator in acid?","Red/orange"],["pH of a neutral substance?","7"],["Acid + metal often produces which gas?","Hydrogen"],["What is combustion?","Burning - a reaction with oxygen"]] },
  { subject:"chemistry", year:"y10", name:"GCSE: atomic structure & bonding (AQA 8462)", cards:[["Relative charge of a proton?","+1"],["What is ionic bonding?","Transfer of electrons between a metal and non-metal"],["What is covalent bonding?","Sharing electrons between non-metals"],["How are elements ordered in the periodic table?","By increasing atomic (proton) number"]] },
  { subject:"chemistry", year:"y11", name:"GCSE: chemical & energy changes (AQA 8462)", cards:[["Acid + base gives?","Salt + water (neutralisation)"],["What is an exothermic reaction?","One that releases heat energy"],["Oxidation in terms of electrons?","Loss of electrons"],["How do you find moles from mass?","moles = mass / relative formula mass"]] },
  { subject:"chemistry", year:"y12", name:"A-level: atoms & moles (AQA 7405)", cards:[["Avogadro's number (approx)?","6.02 x 10^23 per mole"],["Define a mole.","The amount containing Avogadro's number of particles"],["What is electronegativity?","An atom's ability to attract a bonding pair of electrons"],["Reduction in terms of electrons?","Gain of electrons"]] },
  { subject:"chemistry", year:"y13", name:"A-level: organic & equilibria (AQA 7405)", cards:[["What is a hydrocarbon?","A compound of only hydrogen and carbon"],["General formula of alkanes?","CnH2n+2"],["What does a catalyst do?","Speeds up a reaction without being used up"],["What is dynamic equilibrium?","Forward and reverse reactions occur at equal rates"]] },
  { subject:"science", year:"reception", name:"Push, pull & sound", cards:[["Do you push or pull a door towards you?","Pull"],["What do we hear with?","Our ears"],["Does a ball roll faster downhill or uphill?","Downhill"],["What gives us light and heat in the day?","The Sun"]] },
  { subject:"science", year:"y1", name:"Light & dark", cards:[["Where does daylight come from?","The Sun"],["Can you see in complete darkness?","No"],["What do we call it when the Sun goes down?","Sunset/night"],["Name something that makes light.","The Sun, a lamp or a torch"]] },
  { subject:"science", year:"y2", name:"Forces & movement", cards:[["What is a push or a pull called?","A force"],["What slows a rolling ball down?","Friction"],["Does a heavier object need more or less force to move?","More"],["What pulls things down to the ground?","Gravity"]] },
  { subject:"science", year:"y3", name:"Forces & magnets", cards:[["What force pulls objects to Earth?","Gravity"],["What do magnets attract?","Magnetic metals like iron and steel"],["What are the two poles of a magnet?","North and south"],["Do two north poles attract or repel?","Repel"]] },
  { subject:"science", year:"y4", name:"Sound & electricity", cards:[["What causes sound?","Vibrations"],["How does sound travel to our ears?","As waves through the air"],["What is needed for a simple circuit to work?","A complete loop with a power source"],["Name a device that uses electricity.","Lamp, TV or phone"]] },
  { subject:"science", year:"y5", name:"Earth & space", cards:[["What does the Earth orbit?","The Sun"],["What orbits the Earth?","The Moon"],["How long does Earth take to orbit the Sun?","One year (365 days)"],["Why do we have day and night?","The Earth spins on its axis"]] },
  { subject:"science", year:"y6", name:"Light & circuits", cards:[["How does light travel?","In straight lines"],["Why do we see objects?","Light reflects off them into our eyes"],["What does a switch do in a circuit?","Opens or closes the circuit"],["What is a shadow?","Where an object blocks light"]] },
  { subject:"physics", year:"y7", name:"KS3: forces & energy", cards:[["What force pulls objects towards Earth?","Gravity"],["What is friction?","A force that opposes motion between surfaces"],["What unit is force measured in?","Newtons (N)"],["Name a renewable energy source.","Solar, wind, hydro or geothermal"]] },
  { subject:"physics", year:"y8", name:"KS3: energy & motion", cards:[["What is speed?","How fast something moves (distance over time)"],["Name a type of energy.","Kinetic, thermal, chemical or gravitational"],["A Newton meter measures what?","Force"],["Can energy be created or destroyed?","No - it is transferred or stored"]] },
  { subject:"physics", year:"y9", name:"KS3: electricity & waves", cards:[["Unit of current?","Amperes/amps (A)"],["Unit of voltage?","Volts (V)"],["Name the two types of wave.","Transverse and longitudinal"],["Series circuit: one bulb breaks - what happens?","They all go out"]] },
  { subject:"physics", year:"y10", name:"GCSE: energy & electricity (AQA 8463)", cards:[["Equation for power from energy?","power = energy / time"],["Unit of energy?","Joules (J)"],["State Ohm's law.","V = I x R"],["Equation linking charge, current, time?","charge = current x time (Q = It)"]] },
  { subject:"physics", year:"y11", name:"GCSE: forces & waves (AQA 8463)", cards:[["Equation for speed?","speed = distance / time"],["Newton's second law equation?","Force = mass x acceleration (F = ma)"],["Equation for weight?","weight = mass x gravitational field strength"],["Wave speed equation?","wave speed = frequency x wavelength"]] },
  { subject:"physics", year:"y12", name:"A-level: mechanics (AQA 7408)", cards:[["What is acceleration?","The rate of change of velocity"],["Kinetic energy equation?","KE = half m v squared"],["Newton's third law?","Every action has an equal and opposite reaction"],["Equation for momentum?","momentum = mass x velocity (p = mv)"]] },
  { subject:"physics", year:"y13", name:"A-level: fields & particles (AQA 7408)", cards:[["g on Earth (approx)?","9.8 N/kg (or m/s^2)"],["Unit of frequency?","Hertz (Hz)"],["What is a gravitational field?","A region where a mass experiences a force"],["Speed of light (approx)?","3 x 10^8 m/s"]] },
  { subject:"history", year:"reception", name:"Long ago & now", cards:[["What is a very old building where a king might live?","A castle"],["Are dinosaurs alive today?","No"],["What do we call the time before now?","The past"],["Who lives in a castle in stories?","Kings and queens"]] },
  { subject:"history", year:"y1", name:"The past & famous people", cards:[["What is a monarch?","A king or queen"],["What do we call someone who explores new places?","An explorer"],["What did people use before cars to travel?","Horses"],["What is a museum?","A place that keeps old and important things"]] },
  { subject:"history", year:"y2", name:"Great people & events", cards:[["Who was Florence Nightingale?","A famous nurse"],["What was the Great Fire of London?","A huge fire that burned London in 1666"],["What was a knight?","A soldier long ago who fought on horseback"],["What is a timeline?","A line showing events in the order they happened"]] },
  { subject:"history", year:"y3", name:"Stone Age to Romans", cards:[["What came before the Bronze Age?","The Stone Age"],["Who built roads across ancient Britain?","The Romans"],["What were the earliest tools made from?","Stone"],["What is a pharaoh?","An ancient Egyptian ruler"]] },
  { subject:"history", year:"y4", name:"Ancient civilisations", cards:[["Which river was ancient Egypt built around?","The Nile"],["What were Egyptian pyramids used for?","Burying pharaohs"],["What did the Ancient Greeks help start?","Democracy and the Olympics"],["What is an archaeologist?","Someone who studies the past by digging up remains"]] },
  { subject:"history", year:"y5", name:"Invaders & settlers", cards:[["Who were the Vikings?","Raiders and settlers from Scandinavia"],["Who were the Anglo-Saxons?","Settlers in Britain after the Romans left"],["In which year was the Battle of Hastings?","1066"],["Who won the Battle of Hastings?","William the Conqueror (the Normans)"]] },
  { subject:"history", year:"y6", name:"20th century Britain", cards:[["In which years was World War II?","1939 to 1945"],["Who was UK PM for most of WWII?","Winston Churchill"],["What was the Blitz?","The German bombing of British cities"],["What were evacuees?","Children moved from cities to the countryside for safety"]] },
  { subject:"history", year:"y7", name:"KS3: Medieval England", cards:[["In which year was the Battle of Hastings?","1066"],["What was the Magna Carta (1215)?","A charter limiting the king's power"],["What was the Black Death?","A deadly plague in the 1300s"],["What was the feudal system?","A social order with the king at the top and peasants at the bottom"]] },
  { subject:"history", year:"y8", name:"KS3: Tudors & Industry", cards:[["Who was Henry VIII?","A Tudor king famous for his six wives"],["Who was Elizabeth I?","Henry VIII's daughter, the 'Virgin Queen'"],["What was the Industrial Revolution?","The shift to factories and machines from the 1700s"],["What powered many Industrial machines?","Steam, made from coal"]] },
  { subject:"history", year:"y9", name:"KS3: WWI & the wider world", cards:[["In which years was World War I?","1914 to 1918"],["What triggered WWI in 1914?","The assassination of Archduke Franz Ferdinand"],["What were the trenches?","Ditches soldiers fought from on the Western Front"],["What was the transatlantic slave trade?","The forced transport of enslaved Africans to the Americas"]] },
  { subject:"history", year:"y10", name:"GCSE: causes & consequences (AQA 8145)", cards:[["Name one long-term cause of WWI.","Militarism, alliances, imperialism or nationalism"],["What was the Treaty of Versailles?","The 1919 treaty that punished Germany after WWI"],["Who led Nazi Germany from 1933?","Adolf Hitler"],["What was the Weimar Republic?","Germany's government from 1919 to 1933"]] },
  { subject:"history", year:"y11", name:"GCSE: the modern world (AQA 8145)", cards:[["What was the Cold War?","Tension between the USA and USSR after WWII"],["When did the NHS begin?","1948"],["What was the Holocaust?","The Nazi genocide of six million Jewish people"],["What was the Cuban Missile Crisis?","A 1962 nuclear standoff between the USA and USSR"]] },
  { subject:"history", year:"y12", name:"A-level: sources & interpretations (AQA 7042)", cards:[["What is a primary source?","A source from the time being studied"],["What is a secondary source?","A source created later, interpreting events"],["What is historiography?","The study of how history is written and interpreted"],["What is bias in a source?","A one-sided or unbalanced viewpoint"]] },
  { subject:"history", year:"y13", name:"A-level: themes & debates (AQA 7042)", cards:[["What is 'cause and consequence'?","Why something happened and its effects"],["What is 'continuity and change'?","What stayed the same and what changed over time"],["What is a revisionist historian?","One who challenges the accepted interpretation"],["Why corroborate sources?","To check reliability by comparing them"]] },
  { subject:"geography", year:"reception", name:"My world", cards:[["What do we call the place where you live?","Home (a house or flat)"],["What falls from the sky when it rains?","Water/rain"],["Is the sea salt water or fresh water?","Salt water"],["What do we wear when it is cold?","Warm clothes (coat, hat)"]] },
  { subject:"geography", year:"y1", name:"Weather & seasons", cards:[["Name the four seasons.","Spring, summer, autumn, winter"],["Which season is usually coldest?","Winter"],["What do we call frozen rain?","Snow (or hail)"],["What tool shows which way is North?","A compass"]] },
  { subject:"geography", year:"y2", name:"Maps & places", cards:[["What is a map?","A drawing of an area from above"],["What is the capital of England?","London"],["What is a globe?","A model of the Earth"],["What do we call a very large area of land?","A continent"]] },
  { subject:"geography", year:"y3", name:"Continents & oceans", cards:[["How many continents are there?","Seven"],["What is the largest ocean?","The Pacific Ocean"],["Name the four countries of the UK.","England, Scotland, Wales, Northern Ireland"],["What is the equator?","The imaginary line around the middle of the Earth"]] },
  { subject:"geography", year:"y4", name:"The UK & Europe", cards:[["What is the capital of Scotland?","Edinburgh"],["What is the longest river in the UK?","The River Severn"],["What continent is France in?","Europe"],["What are lines running east-west on a map called?","Lines of latitude"]] },
  { subject:"geography", year:"y5", name:"Rivers & mountains", cards:[["What is the source of a river?","Where a river begins"],["What is the mouth of a river?","Where a river meets the sea"],["Highest mountain on Earth?","Mount Everest"],["What is a tributary?","A smaller river that joins a larger one"]] },
  { subject:"geography", year:"y6", name:"Climate & the world", cards:[["What is a rainforest?","A dense forest with high rainfall, often near the equator"],["What is a desert?","A very dry region with little rainfall"],["Longest river in the world?","The Nile (or Amazon, by some measures)"],["What is climate?","The average weather of a place over many years"]] },
  { subject:"geography", year:"y7", name:"KS3: map & fieldwork skills", cards:[["What do contour lines show?","The height/relief of the land"],["What is a grid reference used for?","Locating a place on a map"],["Name the four compass points.","North, East, South, West"],["What is an Ordnance Survey map?","A detailed UK map used for navigation"]] },
  { subject:"geography", year:"y8", name:"KS3: tectonics & biomes", cards:[["What causes earthquakes?","Movement of tectonic plates"],["What is a biome?","A large region defined by its climate, plants and animals"],["What is molten rock underground called?","Magma"],["What is a tsunami?","A large sea wave, often from an underwater earthquake"]] },
  { subject:"geography", year:"y9", name:"KS3: development & population", cards:[["What is an HIC?","A high-income (more developed) country"],["What is urbanisation?","The growth in the share of people living in cities"],["What is migration?","People moving from one place to live in another"],["What is population density?","The number of people per square kilometre"]] },
  { subject:"geography", year:"y10", name:"GCSE: physical geography (AQA 8035)", cards:[["What is erosion?","The wearing away and removal of rock or soil"],["Name a coastal defence.","Sea wall, groynes, rock armour or beach nourishment"],["What is the greenhouse effect?","Gases trapping heat, warming the planet"],["What is a natural hazard?","A natural event that threatens people or property"]] },
  { subject:"geography", year:"y11", name:"GCSE: human geography (AQA 8035)", cards:[["What is a megacity?","A city with over 10 million people"],["What is globalisation?","The growing connection of the world's economies and cultures"],["What is a renewable resource?","One that is naturally replenished"],["What is sustainability?","Meeting today's needs without harming the future"]] },
  { subject:"geography", year:"y12", name:"A-level: physical systems (AQA 7037)", cards:[["What is the water cycle?","The continuous movement of water on Earth"],["What is a drainage basin?","The area drained by a river and its tributaries"],["What is carbon sequestration?","The capture and storage of carbon"],["What is a positive feedback loop?","A change that amplifies itself"]] },
  { subject:"geography", year:"y13", name:"A-level: human systems (AQA 7037)", cards:[["What is a superpower?","A country with dominant global influence"],["What is a trade bloc?","A group of countries with reduced trade barriers"],["What is deindustrialisation?","The decline of manufacturing in a region"],["What is a place's identity?","The meaning and character people attach to it"]] },
  { subject:"re", year:"reception", name:"Special times & places", cards:[["What building do Christians go to?","A church"],["What do we call a special day like a birthday?","A celebration"],["Which festival has a tree and presents?","Christmas"],["What do many people do to give thanks before eating?","Say a prayer or grace"]] },
  { subject:"re", year:"y1", name:"Celebrations", cards:[["What is the Hindu festival of light?","Diwali"],["What do Christians celebrate at Easter?","The resurrection of Jesus"],["What book is holy to Christians?","The Bible"],["What do we call a place to worship?","A place of worship (church, mosque, temple)"]] },
  { subject:"re", year:"y2", name:"Stories & beliefs", cards:[["Who is important in Christianity?","Jesus"],["Where do Muslims worship?","A mosque"],["What is a symbol of Christianity?","The cross"],["What do we call a leader of prayers in a church?","A priest or vicar"]] },
  { subject:"re", year:"y3", name:"World religions: places & books", cards:[["Holy book of Islam?","The Qur'an"],["Where do Jewish people worship?","A synagogue"],["Where do Hindus often worship?","A temple (mandir)"],["What symbol represents Judaism?","The Star of David"]] },
  { subject:"re", year:"y4", name:"Festivals & practices", cards:[["What is Ramadan?","The Muslim month of fasting"],["What is Hanukkah?","The Jewish festival of lights"],["What is the Hindu festival of colour?","Holi"],["What is a pilgrimage?","A special journey to a holy place"]] },
  { subject:"re", year:"y5", name:"Beliefs about God", cards:[["What is monotheism?","Belief in one God"],["What is polytheism?","Belief in many gods"],["What do Muslims call God?","Allah"],["Where do Muslims make the Hajj pilgrimage?","Mecca (Makkah)"]] },
  { subject:"re", year:"y6", name:"Founders & teachings", cards:[["Who founded Christianity?","Jesus Christ"],["Who is the main prophet of Islam?","Muhammad (peace be upon him)"],["Who founded Buddhism?","Siddhartha Gautama (the Buddha)"],["What is the 'golden rule' shared by many faiths?","Treat others as you wish to be treated"]] },
  { subject:"re", year:"y7", name:"KS3: major religions", cards:[["The Five Pillars belong to which religion?","Islam"],["What do Buddhists aim to reach?","Enlightenment (Nirvana)"],["What is the Christian Trinity?","Father, Son and Holy Spirit"],["What is karma?","The idea that actions have consequences"]] },
  { subject:"re", year:"y8", name:"KS3: beliefs & practices", cards:[["What is prayer?","Communicating with God or the divine"],["What is a sacred text?","A holy or religious book"],["What is worship?","Showing devotion to God"],["What is a moral?","A principle about right and wrong"]] },
  { subject:"re", year:"y9", name:"KS3: ethics & big questions", cards:[["What is an ethical question?","A question about what is right or wrong"],["What does 'sanctity of life' mean?","The belief that life is holy or God-given"],["What is meant by 'afterlife'?","Belief in existence after death"],["What is a conscience?","An inner sense of right and wrong"]] },
  { subject:"re", year:"y10", name:"GCSE: beliefs (options vary)", cards:[["What does 'omnipotent' mean?","All-powerful"],["What does 'omniscient' mean?","All-knowing"],["What does 'omnibenevolent' mean?","All-loving"],["What is the problem of evil?","Why a good God allows suffering"]] },
  { subject:"re", year:"y11", name:"GCSE: ethics & society (options vary)", cards:[["What is 'free will'?","The ability to choose one's own actions"],["What is justice?","Fairness and giving people what they are due"],["What is a moral dilemma?","A choice between two conflicting options"],["What is forgiveness?","Choosing to pardon a wrongdoing"]] },
  { subject:"re", year:"y12", name:"A-level: philosophy of religion", cards:[["What is the design argument?","That the universe's order implies a designer"],["What is the cosmological argument?","That everything has a cause, leading back to God"],["What is atheism?","The belief that there is no God"],["What is agnosticism?","The view that we cannot know if God exists"]] },
  { subject:"re", year:"y13", name:"A-level: ethics & thought", cards:[["What is utilitarianism?","The greatest good for the greatest number"],["What is moral absolutism?","The view that some acts are always right or wrong"],["What is relativism?","The view that morality depends on context or culture"],["What is situation ethics?","Judging actions by the most loving outcome"]] },
  { subject:"citizenship", year:"y7", name:"KS3: how government works", cards:[["Name the two Houses of Parliament.","The House of Commons and the House of Lords"],["What is an MP?","A Member of Parliament, elected to represent an area"],["What is a general election?","A vote to choose MPs and the government"],["Minimum voting age in UK general elections?","18"]] },
  { subject:"citizenship", year:"y8", name:"KS3: law & rights", cards:[["What is the rule of law?","The idea that everyone must follow the law equally"],["What are human rights?","Basic rights and freedoms belonging to all people"],["Civil vs criminal law?","Civil settles disputes; criminal deals with offences against society"],["What is a jury?","Members of the public who decide a verdict in court"]] },
  { subject:"citizenship", year:"y9", name:"KS3: society & media", cards:[["What is a pressure group?","A group that campaigns to influence policy"],["What is the opposite of democracy?","Dictatorship"],["What is the role of a free press?","To inform the public and hold power to account"],["What is discrimination?","Treating people unfairly because of who they are"]] },
  { subject:"citizenship", year:"y10", name:"GCSE: government & politics", cards:[["Role of the Prime Minister?","Leader of the government"],["What does the judiciary do?","Interprets and applies the law"],["What is devolution?","Passing some powers to Scotland, Wales and NI"],["What is a coalition government?","When two or more parties govern together"]] },
  { subject:"citizenship", year:"y11", name:"GCSE: rights & the wider world", cards:[["What is the UN?","The United Nations - promotes global cooperation"],["What is the ECHR?","The European Convention on Human Rights"],["What is 'active citizenship'?","Taking part to improve your community"],["What is a referendum?","A public vote on a single question"]] },
  { subject:"citizenship", year:"y12", name:"A-level: political ideas", cards:[["What is democracy?","Rule by the people, usually via elected representatives"],["What is the left-right spectrum?","A scale from socialist (left) to conservative (right)"],["What is a constitution?","The rules setting out how a country is governed"],["What is liberalism?","A belief in individual freedom and rights"]] },
  { subject:"citizenship", year:"y13", name:"A-level: politics in action", cards:[["Pressure group vs political party?","A party seeks power; a pressure group influences policy"],["What is first-past-the-post?","A system where the candidate with most votes wins"],["What is separation of powers?","Dividing power between government, parliament and courts"],["What is sovereignty?","Supreme legal authority or power"]] },
  { subject:"it", year:"reception", name:"Using technology", cards:[["Name something you can watch programmes on.","A TV or tablet"],["What do we press to turn a device on?","The power button"],["Is a mouse used with a computer or a car?","A computer"],["What should you do if something on a screen worries you?","Tell an adult"]] },
  { subject:"it", year:"y1", name:"Parts of a computer", cards:[["What do we type on?","A keyboard"],["What do we look at to see the computer?","The screen/monitor"],["What do we move to point on screen?","A mouse"],["Is a computer good at following instructions?","Yes"]] },
  { subject:"it", year:"y2", name:"Instructions & algorithms", cards:[["What is an algorithm?","A set of step-by-step instructions"],["What does a robot need to move correctly?","Clear instructions"],["What do we call fixing a mistake in code?","Debugging"],["Name an input device.","Keyboard, mouse or microphone"]] },
  { subject:"it", year:"y3", name:"Computers & devices", cards:[["What is hardware?","The physical parts of a computer you can touch"],["What is software?","Programs and apps that run on a computer"],["Name an output device.","Monitor, speakers or printer"],["What is a file?","A saved piece of work on a computer"]] },
  { subject:"it", year:"y4", name:"The internet & searching", cards:[["What is the internet?","A global network connecting computers"],["What is a web browser?","A program used to view websites"],["What is a search engine?","A tool to find things online"],["Why check if online information is true?","Anyone can post online, so it may be wrong"]] },
  { subject:"it", year:"y5", name:"E-safety", cards:[["What does a password protect?","Your account and personal information"],["Why not share personal details online?","To stay safe from strangers and scams"],["What should you do about mean messages online?","Tell a trusted adult and don't reply"],["What is a strong password?","A long mix of letters, numbers and symbols"]] },
  { subject:"it", year:"y6", name:"Programming basics", cards:[["What is a loop?","Code that repeats"],["What is a variable?","A named store for a value"],["What is a sequence in code?","Instructions carried out in order"],["What is selection (IF) in code?","Choosing what to do based on a condition"]] },
  { subject:"it", year:"y7", name:"KS3: binary & data", cards:[["What number system do computers use?","Binary (0s and 1s)"],["What is 2 in binary?","10"],["How many bits are in a byte?","8"],["What do pixels make up?","An image"]] },
  { subject:"it", year:"y8", name:"KS3: programming", cards:[["What is an IF statement?","A conditional that runs code only if something is true"],["What is a function?","A reusable block of code that does a task"],["What is an operator? Give one.","A symbol like + or > used in calculations/comparisons"],["What does 'iteration' mean?","Repeating (looping) part of a program"]] },
  { subject:"it", year:"y9", name:"KS3: computers & networks", cards:[["What does CPU stand for?","Central Processing Unit"],["What is RAM?","Temporary memory used while a computer is running"],["What is a network?","Computers connected to share data"],["Hardware vs software?","Hardware is physical; software is programs"]] },
  { subject:"it", year:"y10", name:"GCSE: fundamentals (AQA 8525)", cards:[["Decimal 5 in binary?","101"],["What is an algorithm?","A step-by-step set of instructions to solve a problem"],["What is malware?","Malicious software designed to harm or exploit"],["What is a data type? Give one.","A category of data, e.g. integer, string, boolean"]] },
  { subject:"it", year:"y11", name:"GCSE: systems & security (AQA 8525)", cards:[["What does a compiler do?","Translates code into machine code all at once"],["What is hexadecimal?","A base-16 number system"],["What is phishing?","Tricking people into revealing information via fake messages"],["Purpose of an operating system?","To manage hardware and run software"]] },
  { subject:"it", year:"y12", name:"A-level: programming & theory", cards:[["What is object-oriented programming?","Programming based on objects and classes"],["What is Big O notation?","A way to describe an algorithm's efficiency"],["What is a stack?","A last-in-first-out (LIFO) data structure"],["What is recursion?","When a function calls itself"]] },
  { subject:"it", year:"y13", name:"A-level: systems & data", cards:[["What is a relational database?","Data stored in linked tables"],["What is normalisation?","Organising a database to reduce redundancy"],["What is TCP/IP?","The core set of protocols for internet communication"],["What is encryption?","Encoding data so only authorised people can read it"]] },
];

const starterKey = (d) => `${d.subject}:${d.year}:${d.name}`;


const newCard = (deckId, front, back) => ({
  id: uid(), deckId, front, back,
  ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null,
});

// SM-2 scheduler. quality: 1 = Again, 3 = Hard, 4 = Good, 5 = Easy.
function schedule(card, q) {
  let { ef = 2.5, reps = 0, interval = 0 } = card;
  if (q < 3) { reps = 0; interval = 0; }
  else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 6;
    else interval = Math.round(interval * ef);
    reps += 1;
  }
  ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (ef < 1.3) ef = 1.3;
  return { ...card, ef, reps, interval, due: Date.now() + interval * DAY, lastReviewed: Date.now() };
}

const isDue = (c) => c.due <= Date.now();
const fmtNext = (interval) =>
  interval <= 0 ? "soon" : interval === 1 ? "1 day" : interval < 30 ? `${interval} days`
  : interval < 365 ? `${Math.round(interval / 30)} mo` : `${(interval / 365).toFixed(1)} yr`;

const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const computeStreak = (log) => { if (!log) return 0; let n = 0; const d = new Date(); const has = (x) => (log[todayKey(x)] || 0) > 0; if (!has(d)) d.setDate(d.getDate() - 1); while (has(d)) { n++; d.setDate(d.getDate() - 1); } return n; };

const sampleData = () => {
  const m = { id: uid(), name: "Sample: Numbers to 20", subject: "maths", year: "y1", createdAt: Date.now() };
  const mc = [
    ["What is 2 + 3?", "5"], ["What is 10 + 5?", "15"], ["What comes after 19?", "20"],
    ["What is 4 + 4?", "8"], ["Which is bigger — 7 or 12?", "12"],
  ].map(([f, b]) => newCard(m.id, f, b));
  const g = { id: uid(), name: "Sample: World capitals", subject: "geography", year: "y6", createdAt: Date.now() + 1 };
  const gc = [
    ["Capital of Japan?", "Tokyo"], ["Capital of Australia?", "Canberra (not Sydney!)"],
    ["Capital of Canada?", "Ottawa"], ["Capital of Brazil?", "Brasília"], ["Capital of Egypt?", "Cairo"],
  ].map(([f, b]) => newCard(g.id, f, b));
  return { decks: [m, g], cards: [...mc, ...gc], yearFilter: "all" };
};

// give older decks a subject/year field if missing
const migrate = (data) => ({
  ...data,
  decks: data.decks.map((d) => ({ ...d, subject: d.subject || "other", year: d.year ?? null })),
});

export default function App() {
  const [data, setData] = useState({ decks: [], cards: [], yearFilter: "all" });
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("subjects"); // subjects | decks | manage | study
  const [activeSubject, setActiveSubject] = useState(null);
  const [activeDeck, setActiveDeck] = useState(null);
  const [session, setSession] = useState(null);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(STORE_KEY);
        setData(migrate(JSON.parse(res.value)));
      } catch {
        const seed = sampleData();
        setData(seed);
        try { await window.storage.set(STORE_KEY, JSON.stringify(seed), false); } catch {}
      } finally { setLoading(false); }
    })();
  }, []);

  const persist = useCallback(async (next) => {
    setData(next);
    try {
      const ok = await window.storage.set(STORE_KEY, JSON.stringify(next), false);
      if (!ok) flash("Couldn't save — check your connection");
    } catch { flash("Couldn't save — check your connection"); }
  }, []);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2200); };

  const yearFilter = data.yearFilter || "all";
  const setYearFilter = (yf) => persist({ ...data, yearFilter: yf });
  const matchYear = (d) => yearFilter === "all" || !d.year || d.year === yearFilter;
  const answerMode = data.answerMode || "flip";
  const setAnswerMode = (m) => persist({ ...data, answerMode: m });
  const themeMode = data.themeMode || "dark";
  const setThemeMode = (m) => persist({ ...data, themeMode: m });
  const accent = data.accent || "";
  const setAccent = (c) => persist({ ...data, accent: c || null });
  const bg = data.bg || "";
  const setBg = (c) => persist({ ...data, bg: c || null });
  // when a custom colour is chosen, light/dark makes a lighter or darker version of it
  const palette = (v, dark) => dark ? {
    "--bg": v, background: v,
    "--text": "#f5f7ff", "--muted": "color-mix(in srgb, #f5f7ff 60%, transparent)",
    "--surface": `color-mix(in srgb, ${v} 80%, #ffffff)`,
    "--surface2": `color-mix(in srgb, ${v} 70%, #ffffff)`,
    "--line": `color-mix(in srgb, ${v} 60%, #ffffff)`,
  } : {
    "--bg": v, background: v,
    "--text": "#1f2540", "--muted": "#5f6684",
    "--surface": `color-mix(in srgb, ${v} 22%, #ffffff)`,
    "--surface2": `color-mix(in srgb, ${v} 45%, #ffffff)`,
    "--line": `color-mix(in srgb, ${v} 60%, #0b1020)`,
  };
  const baseColour = bg || accent;
  const font = data.font || "lexend";
  const setFont = (f) => persist({ ...data, font: f });
  const kidsYear = ["reception", "y1", "y2"].includes(yearFilter);
  const decor = normalizeDecor(data.decor, kidsYear);
  const toggleDecor = (id) => { const next = decor.includes(id) ? decor.filter((x) => x !== id) : [...decor, id]; persist({ ...data, decor: next }); };
  const clearDecor = () => persist({ ...data, decor: [] });
  const decorColor = data.decorColor || "";
  const setDecorColor = (c) => persist({ ...data, decorColor: c });
  const effAccent = accent || (bg ? shade(bg, themeMode !== "light" ? 0.42 : -0.46) : "");
  const rootStyle = { "--font-d": fontStack(font), "--font-b": fontStack(font) };
  if (baseColour) {
    const dark = themeMode !== "light";
    const eff = dark
      ? `color-mix(in srgb, ${baseColour} 32%, #0e0e1a)`
      : `color-mix(in srgb, ${baseColour} 40%, #ffffff)`;
    Object.assign(rootStyle, palette(eff, dark));
    const acc = accent || (bg ? shade(bg, dark ? 0.42 : -0.46) : "");
    if (acc) { rootStyle["--gold"] = acc; rootStyle["--sc"] = acc; rootStyle["--gold-ink"] = inkFor(acc); }
  }
  const voiceName = data.voiceName || "";
  setVoiceName(voiceName);
  const onSetVoiceName = (n) => { setVoiceName(n || null); persist({ ...data, voiceName: n }); };

  // ---- student name profiles (local only, no accounts) ----
  const students = data.students || [];
  const activeStudent = data.activeStudent || (students[0] && students[0].id) || "";
  const activeName = (students.find((s) => s.id === activeStudent) || {}).name || "";
  const addStudent = (name) => {
    const n = (name || "").trim().slice(0, 24);
    if (!n) return;
    const id = uid();
    persist({ ...data, students: [...students, { id, name: n }], activeStudent: activeStudent || id });
  };
  const removeStudent = (id) => {
    const next = students.filter((s) => s.id !== id);
    persist({ ...data, students: next, activeStudent: activeStudent === id ? ((next[0] && next[0].id) || null) : activeStudent });
  };
  const selectStudent = (id) => persist({ ...data, activeStudent: id });
  const onboarded = !!data.onboarded;
  const finishWelcome = (name, year) => {
    const n = (name || "").trim().slice(0, 24);
    const id = uid();
    persist({
      ...data,
      students: n ? [...students, { id, name: n }] : students,
      activeStudent: n ? id : activeStudent,
      yearFilter: year || yearFilter,
      onboarded: true,
    });
    setView("subjects");
  };
  const showWelcomeAgain = () => persist({ ...data, onboarded: false });

  // ---- selectors (subject + year aware) ----
  const cardsOf = (deckId) => data.cards.filter((c) => c.deckId === deckId);
  const dueCount = (deckId) => cardsOf(deckId).filter(isDue).length;
  const decksOf = (subjectKey) => data.decks.filter((d) => d.subject === subjectKey && matchYear(d));
  const subjectDue = (sk) => decksOf(sk).reduce((n, d) => n + dueCount(d.id), 0);
  const subjectDecks = (sk) => decksOf(sk).length;

  const KNOWN = new Set([...SUBJECTS.map((s) => s.key), "science"]);
  const hasOther = data.decks.some((d) => !KNOWN.has(d.subject));
  const primaryYear = ["reception", "y1", "y2", "y3", "y4", "y5", "y6"].includes(yearFilter);
  const subjectScope = { science: "primary", biology: "secondary", chemistry: "secondary", physics: "secondary", citizenship: "secondary" };
  const subjVisible = (k) => { const sc = subjectScope[k]; if (!sc) return true; if (yearFilter === "all") return true; return sc === "primary" ? primaryYear : !primaryYear; };
  const catalogue = [];
  SUBJECTS.forEach((sub) => { catalogue.push(sub); if (sub.key === "english") catalogue.push(SCIENCE); });
  let shownSubjects = catalogue.filter((sub) => subjVisible(sub.key));
  if (hasOther) shownSubjects = [...shownSubjects, OTHER];

  // ---- deck / card ops ----
  const addDeck = (name, year) => {
    const deck = { id: uid(), name: name.trim() || "Untitled deck", subject: activeSubject.key, year: year || null, createdAt: Date.now() };
    persist({ ...data, decks: [...data.decks, deck] });
  };
  const deleteDeck = (deckId) => persist({
    decks: data.decks.filter((d) => d.id !== deckId),
    cards: data.cards.filter((c) => c.deckId !== deckId),
    yearFilter: data.yearFilter,
  });
  const addCard = (deckId, front, back) => {
    if (!front.trim() || !back.trim()) return;
    persist({ ...data, cards: [...data.cards, newCard(deckId, front.trim(), back.trim())] });
  };
  const addLetterCard = (deckId, pattern, correct, wrong) => {
    const clean = (str) => Array.from(new Set((String(str).toLowerCase().match(/[a-z]/g) || [])));
    const ans = clean(correct); const wr = clean(wrong).filter((l) => !ans.includes(l));
    if (!pattern.includes("_") || ans.length === 0) return;
    persist({ ...data, cards: [...data.cards, { id: uid(), deckId, kind: "letter", front: pattern.trim(), answers: ans, wrong: wr, back: ans.join(", "), ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null }] });
  };
  const deleteCard = (cardId) => persist({ ...data, cards: data.cards.filter((c) => c.id !== cardId) });
  const updateCard = (u) => persist({ ...data, cards: data.cards.map((c) => (c.id === u.id ? u : c)) });

  const deckById = Object.fromEntries(data.decks.map((d) => [d.id, d]));

  // ---- study ----
  const startStudy = (deck, mode) => {
    const pool = cardsOf(deck.id).filter((c) => (mode === "cram" ? true : isDue(c)));
    if (pool.length === 0) { flash("Nothing due — try Cram to drill everything"); return; }
    setSession({ deckId: deck.id, mode, answer: answerMode, queue: pool.map((c) => c.id), pos: 0, done: 0, again: 0, origin: "decks" });
    setActiveDeck(deck); setView("study");
  };
  const startMixed = (subjectKeys, mode) => {
    const set = new Set(subjectKeys);
    const deckIds = new Set(data.decks.filter((d) => set.has(d.subject) && matchYear(d)).map((d) => d.id));
    const pool = data.cards.filter((c) => deckIds.has(c.deckId) && (mode === "cram" ? true : isDue(c)));
    if (pool.length === 0) { flash("Nothing due in those subjects — try Cram"); return; }
    setSession({ mixed: true, subjects: subjectKeys, mode, answer: answerMode, queue: shuffle(pool).map((c) => c.id), pos: 0, done: 0, again: 0, origin: "subjects" });
    setActiveDeck(null); setView("study");
  };
  const grade = (q) => {
    if (!session) return;
    const card = data.cards.find((c) => c.id === session.queue[session.pos]);
    if (!card) return;
    const tk = todayKey();
    const log = { ...(data.log || {}), [tk]: ((data.log || {})[tk] || 0) + 1 };
    const sk = deckById[card.deckId]?.subject || "other";
    const prev = (data.perf || {})[sk] || { correct: 0, total: 0 };
    const perf = { ...(data.perf || {}), [sk]: { correct: prev.correct + (q >= 3 ? 1 : 0), total: prev.total + 1 } };
    persist({ ...data, cards: data.cards.map((c) => (c.id === card.id ? schedule(card, q) : c)), log, perf });
    setSession((s) => ({
      ...s, queue: q < 3 ? [...s.queue, card.id] : s.queue,
      pos: s.pos + 1, done: s.done + 1, again: s.again + (q < 3 ? 1 : 0),
    }));
  };
  const endStudy = () => { const origin = session?.origin || "decks"; setSession(null); setActiveDeck(null); setView(origin === "subjects" ? "subjects" : "decks"); };

  const loadStarters = (subjectKey, yearKey) => {
    const have = new Set(data.decks.filter((d) => d.starter).map((d) => d.starter));
    const picks = STARTER.filter((st) => (!subjectKey || st.subject === subjectKey) && (!yearKey || yearKey === "all" || st.year === yearKey) && !have.has(starterKey(st)));
    if (picks.length === 0) { flash("No new starter decks to add here"); return; }
    const nd = [], nc = [];
    const cleanLetters = (str) => Array.from(new Set((String(str).toLowerCase().match(/[a-z]/g) || [])));
    picks.forEach((st) => {
      const id = uid();
      nd.push({ id, name: st.name, subject: st.subject, year: st.year, createdAt: Date.now(), starter: starterKey(st) });
      st.cards.forEach((cd) => {
        if (st.kind === "letter") {
          const ans = cleanLetters(cd[1]); const wrong = cleanLetters(cd[2]).filter((l) => !ans.includes(l));
          nc.push({ id: uid(), deckId: id, kind: "letter", front: cd[0], answers: ans, wrong, back: ans.join(", "), ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null });
        } else if (st.kind === "say") {
          nc.push({ id: uid(), deckId: id, kind: "say", front: cd[0], back: `'${cd[0]}' - as in ${cd[1]}`, answers: [cd[0].toLowerCase(), cd[1].toLowerCase()], say: cd[1], ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null });
        } else if (st.kind === "hear") {
          const wrong = cleanLetters(cd[2]).filter((l) => l !== cd[0].toLowerCase());
          nc.push({ id: uid(), deckId: id, kind: "hear", front: cd[0], answers: [cd[0].toLowerCase()], wrong, back: cd[0], say: cd[1], ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null });
        } else {
          nc.push(newCard(id, cd[0], cd[1]));
        }
      });
    });
    persist({ ...data, decks: [...data.decks, ...nd], cards: [...data.cards, ...nc] });
    flash(`Added ${nd.length} starter deck${nd.length !== 1 ? "s" : ""}`);
  };


  // ---- share / import ----
  const exportDeck = (deck) => JSON.stringify(
    { name: deck.name, subject: deck.subject, year: deck.year, cards: cardsOf(deck.id).map((c) => c.kind === "letter" ? { front: c.front, back: c.back, kind: "letter", answers: c.answers, wrong: c.wrong } : (c.kind === "say" || c.kind === "hear") ? { front: c.front, back: c.back, kind: c.kind, answers: c.answers, wrong: c.wrong, say: c.say } : ({ front: c.front, back: c.back })) }, null, 2);
  const importDeck = (text) => {
    try {
      const p = JSON.parse(text);
      if (!p.name || !Array.isArray(p.cards)) throw new Error();
      const subj = activeSubject ? activeSubject.key : (p.subject || "other");
      const yr = yearFilter !== "all" ? yearFilter : (p.year || null);
      const deck = { id: uid(), name: p.name, subject: subj, year: yr, createdAt: Date.now() };
      const mk = (c) => c.kind === "letter"
        ? { id: uid(), deckId: deck.id, kind: "letter", front: c.front, answers: c.answers || [], wrong: c.wrong || [], back: c.back || (c.answers || []).join(", "), ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null }
        : (c.kind === "say" || c.kind === "hear")
        ? { id: uid(), deckId: deck.id, kind: c.kind, front: c.front, answers: c.answers || [], wrong: c.wrong || [], back: c.back || "", say: c.say || "", ef: 2.5, reps: 0, interval: 0, due: Date.now(), lastReviewed: null }
        : newCard(deck.id, c.front, c.back);
      const cards = p.cards.filter((c) => c.front && (c.back || c.kind)).map(mk);
      persist({ ...data, decks: [...data.decks, deck], cards: [...data.cards, ...cards] });
      flash(`Imported "${p.name}" (${cards.length} cards)`);
      return true;
    } catch { flash("That didn't look like a valid deck"); return false; }
  };

  const totalDue = data.decks.filter(matchYear).reduce((n, d) => n + dueCount(d.id), 0);

  return (
    <div className={["rv-root",
      ["reception", "y1", "y2"].includes(yearFilter) ? "rv-kids" : (["y3", "y4"].includes(yearFilter) ? "rv-junior" : (themeMode === "light" ? "rv-light" : "rv-dark"))
    ].filter(Boolean).join(" ")} style={rootStyle}>
      <style>{CSS}</style>

      <DecorLayer types={decor} color={decorColor} />

      {loading ? (
        <div className="rv-loading"><div className="rv-spinner" /><span>Opening your decks…</span></div>
      ) : !onboarded ? (
        <WelcomeView initialYear={yearFilter} onFinish={finishWelcome} />
      ) : view === "study" && session ? (
        <StudyView
          card={data.cards.find((c) => c.id === session.queue[session.pos])}
          session={session} deckById={deckById} allCards={data.cards}
          onGrade={grade} onExit={endStudy} accent={effAccent}
        />
      ) : view === "manage" && activeDeck ? (
        <ManageView
          deck={activeDeck} subject={subjectByKey(activeDeck.subject)}
          cards={cardsOf(activeDeck.id)} onAdd={addCard} onAddLetter={addLetterCard} onDelete={deleteCard}
          onBack={() => { setActiveDeck(null); setView("decks"); }}
          onExport={() => setModal({ type: "export", deck: activeDeck })} accent={effAccent}
        />
      ) : view === "decks" && activeSubject ? (
        <DecksView
          subject={activeSubject} decks={decksOf(activeSubject.key)}
          yearFilter={yearFilter} onYearChange={setYearFilter}
          dueCount={dueCount} cardCount={(id) => cardsOf(id).length}
          onBack={() => { setActiveSubject(null); setView("subjects"); }}
          onStudy={startStudy} onManage={(d) => { setActiveDeck(d); setView("manage"); }}
          onDelete={(deck) => setModal({ type: "confirm", deck })} onNewDeck={() => setModal({ type: "newdeck" })}
          onImport={() => setModal({ type: "import" })} onLoadStarters={loadStarters}
          answerMode={answerMode} onSetAnswerMode={setAnswerMode} accent={effAccent}
        />
      ) : view === "debug" ? (
        <DebugView voiceName={voiceName} onSetVoiceName={onSetVoiceName} onBack={() => setView("subjects")} />
      ) : view === "settings" ? (
        <SettingsView
          themeMode={themeMode} onSetThemeMode={setThemeMode}
          accent={accent} onSetAccent={setAccent}
          bg={bg} onSetBg={setBg}
          voiceName={voiceName} onSetVoiceName={onSetVoiceName}
          font={font} onSetFont={setFont}
          decor={decor} onToggleDecor={toggleDecor} onClearDecor={clearDecor}
          decorColor={decorColor} onSetDecorColor={setDecorColor}
          students={students} activeStudent={activeStudent}
          onAddStudent={addStudent} onRemoveStudent={removeStudent} onSelectStudent={selectStudent}
          onShowWelcome={showWelcomeAgain}
          onBack={() => setView("subjects")}
        />
      ) : view === "stats" ? (
        <StatsView data={data} onBack={() => setView("subjects")} />
      ) : (
        <SubjectsView
          subjects={shownSubjects} totalDue={totalDue}
          yearFilter={yearFilter} onYearChange={setYearFilter}
          deckCount={subjectDecks} dueCount={subjectDue}
          onPick={(s) => { setActiveSubject(s); setView("decks"); }}
          onStudyMixed={startMixed} onLoadStarters={loadStarters} onOpenStats={() => setView("stats")} onOpenSettings={() => setView("settings")}
          answerMode={answerMode} onSetAnswerMode={setAnswerMode} greetName={activeName} accent={effAccent}
        />
      )}

      {modal?.type === "newdeck" && (
        <NewDeckModal subject={activeSubject} defaultYear={yearFilter !== "all" ? yearFilter : "y1"}
          onClose={() => setModal(null)} onCreate={(n, y) => { addDeck(n, y); setModal(null); }} />
      )}
      {modal?.type === "confirm" && (
        <ConfirmModal
          title="Delete deck?"
          message={`"${modal.deck.name}" and all its cards will be permanently removed.`}
          confirmLabel="Delete deck"
          onConfirm={() => { deleteDeck(modal.deck.id); setModal(null); }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "export" && (
        <ExportModal text={exportDeck(modal.deck)} onClose={() => setModal(null)} onCopied={() => flash("Copied to clipboard")} />
      )}
      {modal?.type === "import" && (
        <ImportModal subject={activeSubject} onClose={() => setModal(null)} onImport={(t) => { if (importDeck(t)) setModal(null); }} />
      )}

      {toast && <div className="rv-toast">{toast}</div>}
    </div>
  );
}

/* ---------- shared: year-group selector ---------- */
function YearSelect({ value, onChange }) {
  return (
    <div className="rv-yearsel">
      <span className="rv-yearsel-label">Year group</span>
      <div className="rv-select-wrap">
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="all">All years</option>
          {YEARS.map((y) => (
            <option key={y.key} value={y.key}>{y.name} · age {y.age} · {y.stage}</option>
          ))}
        </select>
        <ChevronDown size={16} className="rv-select-arrow" />
      </div>
    </div>
  );
}
const YearBadge = ({ year }) => {
  const y = yearByKey(year);
  return <span className="rv-yearbadge" title={y ? `${y.name} · age ${y.age}` : "Any year"}>{y ? y.short : "Any"}</span>;
};

function AnswerModePicker({ value, onChange }) {
  const modes = [["flip", "Flip"], ["type", "Type"], ["quiz", "Quiz"]];
  return (
    <div className="rv-modepick">
      <span className="rv-modepick-label">Answer by</span>
      <div className="rv-seg">
        {modes.map(([k, l]) => (
          <button key={k} type="button" className={"rv-seg-btn" + (value === k ? " on" : "")} onClick={() => onChange(k)}>{l}</button>
        ))}
      </div>
    </div>
  );
}

function VoicePicker({ value, onChange }) {
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => { try { setVoices(window.speechSynthesis.getVoices() || []); } catch (e) {} };
    load();
    try { window.speechSynthesis.addEventListener("voiceschanged", load); } catch (e) {}
    return () => { try { window.speechSynthesis.removeEventListener("voiceschanged", load); } catch (e) {} };
  }, []);
  const en = voices.filter((v) => /^en/i.test(v.lang));
  const list = en.length ? en : voices;
  const alphabet = "abcdefghijklmnopqrstuvwxyz".split("");
  const digraphs = ["ck", "qu", "ch", "sh", "th", "ng", "ai", "ee", "igh", "oa", "oo-long", "oo-short", "ar", "or", "ur", "ow", "oi", "ear", "air", "ure", "er"];
  return (
    <div className="rv-voicebox">
      <div className="rv-modepick">
        <span className="rv-modepick-label">Phonics voice</span>
        {list.length ? (
          <select className="rv-voicesel" value={value || ""} onChange={(e) => onChange(e.target.value)}>
            <option value="">Auto (clearest)</option>
            {list.map((v) => <option key={v.name} value={v.name}>{v.name} - {v.lang}</option>)}
          </select>
        ) : (
          <span className="rv-voicetest-label">No device voices found &mdash; recorded sounds still work</span>
        )}
      </div>
      <div className="rv-voicetest-row">
        <span className="rv-voicetest-label"><Volume2 size={13} /> Tap a letter to hear its sound</span>
        <div className="rv-voiceltrs">
          {alphabet.map((L) => (
            <button key={L} type="button" className="rv-voiceltr" onClick={() => speakLetter(L)}>{L}</button>
          ))}
        </div>
      </div>
      <div className="rv-voicetest-row">
        <span className="rv-voicetest-label"><Volume2 size={13} /> Sounds &amp; digraphs</span>
        <div className="rv-voiceltrs">
          {digraphs.map((d) => (
            <button key={d} type="button" className="rv-voiceltr rv-voiceltr-wide" onClick={() => speakLetter(d)}>{d.replace("-", " ")}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================= DEBUG / SOUND TEST ================= */
function DebugView({ voiceName, onSetVoiceName, onBack }) {
  const audioCount = (typeof window !== "undefined" && window.PHONICS_AUDIO) ? Object.keys(window.PHONICS_AUDIO).length : 0;
  return (
    <div className="rv-page">
      <header className="rv-head">
        <button className="rv-icon" onClick={onBack}><ChevronLeft size={18} /></button>
        <h2 className="rv-title rv-title-sm">Sound &amp; voice test</h2>
        <span style={{ width: 38 }} />
      </header>
      <p className="rv-lede">Choose a voice, then tap any letter or sound to hear it. {audioCount > 0 ? `${audioCount} recorded sounds are loaded — these are used first.` : "No recorded sounds loaded — the device voice is used."}</p>
      <VoicePicker value={voiceName} onChange={onSetVoiceName} />
    </div>
  );
}

/* ================= BACKGROUND DECORATIONS ================= */
const DECOR_OPTIONS = [
  { id: "stars", label: "★ Stars" },
  { id: "hearts", label: "♥ Hearts" },
  { id: "bubbles", label: "● Bubbles" },
  { id: "confetti", label: "▪ Confetti" },
  { id: "flowers", label: "✿ Flowers" },
  { id: "moons", label: "☾ Moons" },
  { id: "notes", label: "♪ Notes" },
  { id: "sparkles", label: "✦ Sparkles" },
  { id: "diamonds", label: "◆ Diamonds" },
  { id: "triangles", label: "▲ Triangles" },
  { id: "rings", label: "○ Rings" },
  { id: "suns", label: "☀ Suns" },
  { id: "clouds", label: "☁ Clouds" },
  { id: "leaves", label: "❧ Leaves" },
  { id: "lightning", label: "⚡ Bolts" },
];
function normalizeDecor(v, kids) {
  if (Array.isArray(v)) return v;
  if (v === undefined || v === null) return kids ? ["stars"] : [];
  if (v === "none") return [];
  if (v === "mix") return ["stars", "hearts", "bubbles", "flowers", "sparkles", "confetti"];
  return [v];
}
const DECOR_POS = [
  { top: "13%", left: "3%", c: "#ffd23f", s: 34 },
  { top: "27%", right: "3.5%", c: "#8b6cff", s: 27 },
  { bottom: "15%", left: "4.5%", c: "#4ec9b0", s: 30 },
  { bottom: "9%", right: "5%", c: "#ff8fab", s: 34 },
  { top: "7%", left: "20%", c: "#5aa9ff", s: 22 },
  { top: "9%", right: "18%", c: "#3fce8f", s: 24 },
  { top: "41%", left: "5.5%", c: "#ff8fab", s: 22 },
  { top: "56%", right: "4.5%", c: "#ffd23f", s: 26 },
  { top: "19%", left: "11%", c: "#8b6cff", s: 20 },
  { bottom: "27%", right: "10%", c: "#5aa9ff", s: 22 },
  { bottom: "7%", left: "22%", c: "#ffb44d", s: 22 },
  { top: "15%", right: "8%", c: "#4ec9b0", s: 20 },
  { top: "35%", left: "13%", c: "#ffd23f", s: 15 },
  { top: "63%", left: "3.5%", c: "#8b6cff", s: 16 },
  { top: "49%", right: "12%", c: "#ff8fab", s: 15 },
  { bottom: "21%", left: "8%", c: "#5aa9ff", s: 15 },
  { bottom: "35%", right: "5.5%", c: "#3fce8f", s: 16 },
  { top: "71%", right: "18%", c: "#ffb44d", s: 15 },
];
function DecorLayer({ types, color }) {
  if (!types || types.length === 0) return null;
  return (
    <div className="rv-decor" aria-hidden="true">
      {DECOR_POS.map((p, i) => {
        const shape = types[i % types.length];
        const st = { "--dc": color || p.c, width: p.s, height: p.s };
        if (p.top) st.top = p.top;
        if (p.bottom) st.bottom = p.bottom;
        if (p.left) st.left = p.left;
        if (p.right) st.right = p.right;
        return <span key={i} className={"rv-dc rv-dc-" + shape} style={st} />;
      })}
    </div>
  );
}

/* ================= WELCOME (first run) ================= */
function WelcomeView({ initialYear, onFinish }) {
  const [name, setName] = useState("");
  const [year, setYear] = useState(initialYear || "all");
  const go = () => onFinish(name, year);
  return (
    <div className="rv-page rv-welcome">
      <div className="rv-welcome-blobs" aria-hidden="true">
        <span className="wb wb1" /><span className="wb wb2" /><span className="wb wb3" /><span className="wb wb4" /><span className="wb wb5" />
        <span className="wstar ws1" /><span className="wstar ws2" /><span className="wstar ws3" />
      </div>
      <div className="rv-welcome-card">
        <div className="rv-welcome-icon"><BookOpen size={32} /></div>
        <h1 className="rv-welcome-title">Welcome!</h1>
        <p className="rv-welcome-sub">Let's set up your revision.</p>
        <label className="rv-welcome-label">Your name</label>
        <input className="rv-input rv-welcome-input" placeholder="Type your name" value={name} maxLength={24} autoFocus
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} />
        <label className="rv-welcome-label">Year group</label>
        <div className="rv-welcome-field"><YearSelect value={year} onChange={setYear} /></div>
        <button className="rv-btn rv-btn-primary rv-welcome-go" onClick={go}><Play size={16} /> Start revising</button>
        <p className="rv-welcome-note">Your name stays on this device — no account or password needed.</p>
      </div>
    </div>
  );
}

/* ================= SETTINGS ================= */
function SettingsView({ themeMode, onSetThemeMode, accent, onSetAccent, bg, onSetBg, voiceName, onSetVoiceName, font, onSetFont, decor, onToggleDecor, onClearDecor, decorColor, onSetDecorColor, students, activeStudent, onAddStudent, onRemoveStudent, onSelectStudent, onShowWelcome, onBack }) {
  const accents = ["#7c5cff", "#4d84e6", "#12b5a5", "#3fce8f", "#ffb44d", "#ff8a5c", "#ff6b6b", "#ff7ab8"];
  const bgs = ["#eef1f8", "#d8f1eb", "#fff3e0", "#fce4ec", "#ece7fb", "#e7f0ff", "#16182c", "#1d2b26"];
  const [nameInput, setNameInput] = useState("");
  const addName = () => { onAddStudent(nameInput); setNameInput(""); };
  return (
    <div className="rv-page">
      <header className="rv-head">
        <button className="rv-icon" onClick={onBack}><ChevronLeft size={18} /></button>
        <h2 className="rv-title rv-title-sm">Settings</h2>
        <span style={{ width: 38 }} />
      </header>

      <h3 className="rv-settings-h">Who's revising?</h3>
      <p className="rv-lede">Add a name for a friendly greeting. Names stay on this device — no account or password needed.</p>
      <div className="rv-colourpanel">
        {students.length > 0 && (
          <div className="rv-namechips">
            {students.map((s) => (
              <span key={s.id} className={"rv-namechip" + (s.id === activeStudent ? " is-on" : "")}>
                <button className="rv-namechip-pick" onClick={() => onSelectStudent(s.id)}>
                  {s.id === activeStudent && <Check size={13} strokeWidth={3} />}{s.name}
                </button>
                <button className="rv-namechip-x" title="Remove name" onClick={() => onRemoveStudent(s.id)}><X size={13} /></button>
              </span>
            ))}
          </div>
        )}
        <div className="rv-addname">
          <input className="rv-input" placeholder="Add a name" value={nameInput} maxLength={24}
            onChange={(e) => setNameInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") addName(); }} />
          <button className="rv-btn rv-btn-primary rv-sm" onClick={addName}><Plus size={15} /> Add</button>
        </div>
      </div>

      <h3 className="rv-settings-h">Appearance</h3>
      <p className="rv-lede">Pick a colour, then choose light or dark for a lighter or darker version of it.</p>
      <div className="rv-colourpanel">
        <div className="rv-colourrow">
          <span className="rv-colourbar-label">Mode</span>
          <div className="rv-modetoggle">
            <button className={"rv-modebtn" + (themeMode !== "light" ? " is-on" : "")} onClick={() => onSetThemeMode("dark")}><Moon size={15} /> Dark</button>
            <button className={"rv-modebtn" + (themeMode === "light" ? " is-on" : "")} onClick={() => onSetThemeMode("light")}><Sun size={15} /> Light</button>
          </div>
        </div>
        <div className="rv-colourrow">
          <span className="rv-colourbar-label">App colour</span>
          <label className="rv-colourpickwrap" title="Pick any colour">
            <input type="color" className="rv-colourpick" value={accent || "#7c5cff"} onChange={(e) => onSetAccent(e.target.value)} />
          </label>
          <div className="rv-swatches">
            {accents.map((c) => (
              <button key={c} className="rv-swatch" style={{ background: c }} onClick={() => onSetAccent(c)} title={c}>
                {accent.toLowerCase() === c && <Check size={13} strokeWidth={3} />}
              </button>
            ))}
          </div>
          <button className="rv-link" onClick={() => onSetAccent("")}>Reset</button>
        </div>
        <div className="rv-colourrow">
          <span className="rv-colourbar-label">Background</span>
          <label className="rv-colourpickwrap" title="Pick any colour">
            <input type="color" className="rv-colourpick" value={bg || "#eef1f8"} onChange={(e) => onSetBg(e.target.value)} />
          </label>
          <div className="rv-swatches">
            {bgs.map((c) => (
              <button key={c} className="rv-swatch" style={{ background: c }} onClick={() => onSetBg(c)} title={c}>
                {bg.toLowerCase() === c && <Check size={13} strokeWidth={3} color={hexLum(c) < 0.5 ? "#fff" : "#333"} />}
              </button>
            ))}
          </div>
          <button className="rv-link" onClick={() => onSetBg("")}>Reset</button>
        </div>
        <div className="rv-colourrow">
          <span className="rv-colourbar-label">Font</span>
          <div className="rv-fontopts">
            {FONT_OPTIONS.map((o) => (
              <button key={o.id} className={"rv-fontopt" + (font === o.id ? " is-on" : "")} style={{ fontFamily: o.stack }} onClick={() => onSetFont(o.id)}>
                {font === o.id && <Check size={13} strokeWidth={3} />} {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="rv-colourrow">
          <span className="rv-colourbar-label">Decorations</span>
          <div className="rv-fontopts">
            {DECOR_OPTIONS.map((o) => (
              <button key={o.id} className={"rv-fontopt" + (decor.includes(o.id) ? " is-on" : "")} onClick={() => onToggleDecor(o.id)}>
                {decor.includes(o.id) && <Check size={13} strokeWidth={3} />} {o.label}
              </button>
            ))}
          </div>
          {decor.length > 0 && <button className="rv-link" onClick={onClearDecor}>Clear</button>}
        </div>
        {decor.length > 0 && (
          <div className="rv-colourrow">
            <span className="rv-colourbar-label">Decoration colour</span>
            <label className="rv-colourpickwrap" title="Pick any colour">
              <input type="color" className="rv-colourpick" value={decorColor || "#ff8fab"} onChange={(e) => onSetDecorColor(e.target.value)} />
            </label>
            <div className="rv-swatches">
              {["#ff6b6b", "#ffb44d", "#ffd23f", "#3fce8f", "#12b5a5", "#4d84e6", "#7c5cff", "#ff7ab8"].map((c) => (
                <button key={c} className="rv-swatch" style={{ background: c }} onClick={() => onSetDecorColor(c)} title={c}>
                  {(decorColor || "").toLowerCase() === c && <Check size={13} strokeWidth={3} color={hexLum(c) < 0.5 ? "#fff" : "#333"} />}
                </button>
              ))}
            </div>
            <button className="rv-link" onClick={() => onSetDecorColor("")}>Rainbow</button>
          </div>
        )}
      </div>

      <h3 className="rv-settings-h">Sound</h3>
      <p className="rv-lede">Choose a voice, then tap any letter or sound to hear it.</p>
      <VoicePicker value={voiceName} onChange={onSetVoiceName} />

      <h3 className="rv-settings-h">Getting started</h3>
      <p className="rv-lede">Show the welcome screen again to change your name or year group there.</p>
      <button className="rv-btn rv-btn-ghost" onClick={onShowWelcome}><RotateCcw size={15} /> Show welcome screen</button>
    </div>
  );
}

/* ================= SUBJECTS ================= */
function SubjectsView({ subjects, totalDue, yearFilter, onYearChange, deckCount, dueCount, onPick, onStudyMixed, onLoadStarters, onOpenStats, onOpenSettings, answerMode, onSetAnswerMode, greetName, accent }) {
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const toggle = (k) => setSelected((prev) => { const n = new Set(prev); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const exit = () => { setSelectMode(false); setSelected(new Set()); };
  const selKeys = [...selected];
  const selDue = selKeys.reduce((n, k) => n + dueCount(k), 0);
  const yLabel = yearFilter === "all" ? "all years" : yearByKey(yearFilter)?.name.toLowerCase();
  const kidsView = ["reception", "y1", "y2"].includes(yearFilter);
  const juniorView = ["y3", "y4"].includes(yearFilter);
  const kidsCols = Math.max(1, Math.ceil(subjects.length / 2));

  return (
    <div className="rv-page">
      <header className="rv-head">
        <div>
          <div className="rv-eyebrow">{greetName ? `Hi, ${greetName}!` : "Spaced repetition"}</div>
          <h1 className="rv-title">Revision</h1>
        </div>
        <div className="rv-head-right">
          <button className="rv-icon" title="Your progress" onClick={onOpenStats}><BarChart3 size={18} /></button>
          <button className="rv-icon" title="Settings" onClick={onOpenSettings}><Settings size={18} /></button>
          <div className="rv-duepill" title="Cards ready for the chosen year group"><Clock size={15} /> {totalDue} due today</div>
        </div>
      </header>

      <YearSelect value={yearFilter} onChange={onYearChange} />
      <AnswerModePicker value={answerMode} onChange={onSetAnswerMode} />

      <div className="rv-subhead">
        <p className="rv-lede">{selectMode ? "Tick the subjects to revise together." : `Pick a subject — showing ${yLabel}.`}</p>
        <div className="rv-linkgroup">
          {!selectMode && <button className="rv-link" onClick={() => onLoadStarters(null, yearFilter)}><PackagePlus size={15} /> Starter decks</button>}
          <button className="rv-link" onClick={() => (selectMode ? exit() : setSelectMode(true))}>
            {selectMode ? "Cancel" : (<><ListChecks size={15} /> Revise several</>)}
          </button>
        </div>
      </div>

      <div className="rv-subjects" style={{ "--bub": `min(200px, calc((100% - ${(kidsCols - 1) * 34 + 2}px) / ${kidsCols}))` }}>
        {subjects.map((s) => {
          const decks = deckCount(s.key), due = dueCount(s.key), on = selected.has(s.key);
          return (
            <button key={s.key} className={`rv-subject ${selectMode ? "selectable" : ""} ${on ? "is-selected" : ""}`}
              style={{ "--sc": "var(--gold)" }} onClick={() => (selectMode ? toggle(s.key) : onPick(s))}>
              {selectMode && <span className="rv-check">{on && <Check size={14} strokeWidth={3} />}</span>}
              <span className="rv-subject-icon"><s.Icon size={22} strokeWidth={2} /></span>
              <span className="rv-subject-name">{s.name}</span>
              <span className="rv-subject-meta">{decks} deck{decks !== 1 ? "s" : ""}{due > 0 && <b> · {due} due</b>}</span>
            </button>
          );
        })}
      </div>

      {selectMode && selected.size > 0 && (
        <div className="rv-selbar">
          <div className="rv-selbar-info">{selected.size} subject{selected.size !== 1 ? "s" : ""} · {selDue} due</div>
          <div className="rv-selbar-actions">
            <button className="rv-btn rv-btn-ghost rv-sm" onClick={() => onStudyMixed(selKeys, "cram")}><Zap size={15} /> Cram</button>
            <button className="rv-btn rv-btn-primary rv-sm" onClick={() => onStudyMixed(selKeys, "due")}><Play size={15} /> Study due</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= DECKS (subject + year) ================= */
function DecksView({ subject, decks, yearFilter, onYearChange, dueCount, cardCount, onBack, onStudy, onManage, onDelete, onNewDeck, onImport, onLoadStarters, answerMode, onSetAnswerMode, accent }) {
  const yLabel = yearFilter === "all" ? null : yearByKey(yearFilter)?.name;
  return (
    <div className="rv-page" style={{ "--sc": "var(--gold)" }}>
      <header className="rv-head">
        <button className="rv-icon" onClick={onBack} title="All subjects"><ChevronLeft size={18} /></button>
        <div className="rv-subject-title">
          <span className="rv-subject-chip"><subject.Icon size={16} /></span>
          <h2 className="rv-title rv-title-sm">{subject.name}</h2>
        </div>
      </header>

      <YearSelect value={yearFilter} onChange={onYearChange} />
      <AnswerModePicker value={answerMode} onChange={onSetAnswerMode} />

      <div className="rv-actions">
        <button className="rv-btn rv-btn-primary" onClick={onNewDeck}><Plus size={17} /> New deck</button>
        <button className="rv-btn rv-btn-ghost" onClick={onImport}><Upload size={16} /> Import</button>
      </div>

      {decks.length === 0 ? (
        <div className="rv-empty">
          <Layers size={40} strokeWidth={1.4} />
          <h3>No {subject.name} decks{yLabel ? ` for ${yLabel}` : ""} yet</h3>
          <p>Make your own deck, or load a ready-made starter deck to begin. Hard cards come back sooner.</p>
          <div className="rv-empty-actions">
            <button className="rv-btn rv-btn-primary" onClick={onNewDeck}><Plus size={17} /> Create a deck</button>
            <button className="rv-btn rv-btn-ghost" onClick={() => onLoadStarters(subject.key, yearFilter)}><PackagePlus size={16} /> Load starter deck</button>
          </div>
        </div>
      ) : (
        <div className="rv-decklist">
          {decks.map((d) => {
            const due = dueCount(d.id), total = cardCount(d.id);
            return (
              <div className="rv-deck" key={d.id}>
                <div className="rv-deck-info" onClick={() => onManage(d)}>
                  <div className="rv-deck-name">{d.name}</div>
                  <div className="rv-deck-meta">
                    <YearBadge year={d.year} />
                    <span>{total} card{total !== 1 ? "s" : ""}</span>
                    <span className={due > 0 ? "rv-due-on" : "rv-due-off"}>{due} due</span>
                  </div>
                </div>
                <div className="rv-deck-ctrls">
                  <button className="rv-icon rv-icon-primary" title="Study due cards" onClick={() => onStudy(d, "due")}><Play size={16} /></button>
                  <button className="rv-icon" title="Cram all cards" onClick={() => onStudy(d, "cram")}><Zap size={16} /></button>
                  <button className="rv-icon" title="Manage cards" onClick={() => onManage(d)}><Pencil size={15} /></button>
                  <button className="rv-icon rv-icon-danger" title="Delete deck" onClick={() => onDelete(d)}><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="rv-foot"><Play size={12} /> studies due cards · <Zap size={12} /> crams the whole deck</p>
    </div>
  );
}

/* ================= STUDY ================= */
const RV_STOP = new Set(["a","an","the","of","is","are","to","and","or","in","on","for","with","that","it","its","as","by","be","was","were","an"]);
const normText = (str) => (str || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const tokenize = (str) => normText(str).split(" ").filter((w) => w && !RV_STOP.has(w));
const lev = (a, b) => {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
};
const tokMatch = (x, y) => {
  if (x === y) return true;
  const short = Math.min(x.length, y.length), long = Math.max(x.length, y.length);
  if (short >= 4 && (x.startsWith(y) || y.startsWith(x))) return true;
  return lev(x, y) <= (long <= 6 ? 1 : 2);
};
const answerForms = (back) => {
  const set = new Set();
  const add = (t) => { const n = normText(t); if (n) set.add(n); };
  add(back); add(back.split("(")[0]);
  back.split(/\/|,| or /i).forEach(add);
  return [...set];
};
// answer matching for typed mode. fuzzy=false requires correct spelling; fuzzy=true tolerates slips.
const matchWith = (typed, back, fuzzy) => {
  const t = normText(typed);
  if (!t) return false;
  const tTok = tokenize(typed);
  for (const form of answerForms(back)) {
    if (t === form) return true;
    const aTok = tokenize(form);
    if (aTok.length === 0) continue;
    // how many of the expected answer's key words the user covered
    let matched = 0;
    for (const at of aTok) if (tTok.some((tt) => fuzzy ? tokMatch(tt, at) : tt === at)) matched++;
    // how many of the user's own words are actually part of the answer (i.e. nothing wrong added)
    let userHits = 0;
    for (const tt of tTok) if (aTok.some((at) => fuzzy ? tokMatch(tt, at) : tt === at)) userHits++;
    const userAllCorrect = tTok.length > 0 && userHits === tTok.length;
    // (1) the user typed only correct words and got at least one key word -> accept
    //     e.g. "water" for "frozen water", or "frozen" for "frozen water"
    if (userAllCorrect && matched >= 1) return true;
    // (2) short answers: all key words present
    if (aTok.length <= 2) { if (matched === aTok.length) return true; }
    // (3) longer answers: most key words present
    else if (matched / aTok.length >= 0.5) return true;
  }
  return false;
};
// "exact" = spelled right; "close" = right idea but a spelling slip; "none" = wrong
const matchLevel = (typed, back) => matchWith(typed, back, false) ? "exact" : matchWith(typed, back, true) ? "close" : "none";
// text-to-speech for "hear" cards; picks a clear UK English voice. no-op if unsupported.
let RV_VOICE_NAME = null;
const setVoiceName = (n) => { RV_VOICE_NAME = n || null; };
const RV_VOICE_PREFS = ["Google UK English Female", "Google UK English Male", "Serena (Premium)", "Kate (Premium)", "Serena (Enhanced)", "Kate (Enhanced)", "Sonia", "Serena", "Kate", "Stephanie", "Daniel (Enhanced)", "Daniel", "Google US English", "Samantha"];
const pickVoice = () => {
  try {
    const vs = window.speechSynthesis.getVoices() || [];
    if (!vs.length) return null;
    if (RV_VOICE_NAME) { const chosen = vs.find((x) => x.name === RV_VOICE_NAME); if (chosen) return chosen; }
    for (const name of RV_VOICE_PREFS) { const v = vs.find((x) => x.name === name); if (v) return v; }
    const enhGB = vs.find((x) => /en[-_]GB/i.test(x.lang) && /(enhanced|premium)/i.test(x.name));
    return enhGB || vs.find((x) => /en[-_]GB/i.test(x.lang)) || vs.find((x) => /^en/i.test(x.lang)) || vs[0];
  } catch (e) { return null; }
};
if (typeof window !== "undefined" && window.speechSynthesis) {
  try { window.speechSynthesis.onvoiceschanged = () => { window.speechSynthesis.getVoices(); }; } catch (e) {}
}
// phonics sounds (not letter names). TTS can only approximate a pure phoneme.
const PHONEME = { a:"aa", b:"buh", c:"kuh", d:"duh", e:"eh", f:"fff", g:"guh", h:"huh", i:"ih", j:"juh", k:"kuh", l:"lll", m:"mmm", n:"nnn", o:"o", p:"puh", q:"kwuh", r:"rrr", s:"sss", t:"tuh", u:"uh", v:"vvv", w:"wuh", x:"kss", y:"yuh", z:"zzz" };
const phonemeFor = (letter) => PHONEME[String(letter || "").toLowerCase()] || String(letter || "");
const speak = (text) => {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new window.SpeechSynthesisUtterance(String(text));
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = "en-GB"; }
    u.rate = 0.7; u.pitch = 1.05;
    window.speechSynthesis.speak(u);
  } catch (e) {}
};
// Plays a recorded clip from a local "phonics" folder (e.g. phonics/a.mp3) if present;
// otherwise falls back to the computer voice. Tries a few common audio types.
const RV_AUDIO_EXTS = ["mp3", "m4a", "ogg", "wav"];
const RV_AUDIO_CACHE = {}; // letter -> winning extension, or "no" if none found
const speakLetter = (letter) => {
  const L = String(letter || "").toLowerCase();
  if (!L) return;
  const fallback = () => speak(phonemeFor(L));
  const AUD = (typeof window !== "undefined" && window.PHONICS_AUDIO) || null;
  if (AUD && AUD[L]) { try { const a = new window.Audio(AUD[L]); a.play(); return; } catch (e) {} }
  if (typeof window === "undefined" || typeof window.Audio === "undefined") { fallback(); return; }
  const cached = RV_AUDIO_CACHE[L];
  if (cached === "no") { fallback(); return; }
  const play = (src, onOk, onFail) => {
    try {
      const a = new window.Audio(src);
      let handled = false;
      a.addEventListener("playing", () => { if (!handled) { handled = true; onOk && onOk(); } });
      a.addEventListener("error", () => { if (!handled) { handled = true; onFail(); } });
      const p = a.play();
      if (p && p.catch) p.catch(() => { if (!handled) { handled = true; onFail(); } });
    } catch (e) { onFail(); }
  };
  const url = (ext) => "phonics/" + encodeURIComponent(L) + "." + ext;
  if (cached) { play(url(cached), null, () => { RV_AUDIO_CACHE[L] = "no"; fallback(); }); return; }
  const tryExt = (i) => {
    if (i >= RV_AUDIO_EXTS.length) { RV_AUDIO_CACHE[L] = "no"; fallback(); return; }
    const ext = RV_AUDIO_EXTS[i];
    play(url(ext), () => { RV_AUDIO_CACHE[L] = ext; }, () => tryExt(i + 1));
  };
  tryExt(0);
};
// short celebratory chime played once when a session is completed
const playFanfare = () => {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      const t = now + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.28, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.42);
    });
    setTimeout(() => { try { ctx.close(); } catch (e) {} }, 1400);
  } catch (e) {}
};
const makeOptions = (card, allCards, deckById, norm) => {
  const key = norm(card.back);
  const pool = allCards.filter((c) => c.id !== card.id && c.back && norm(c.back) !== key);
  const subj = deckById[card.deckId] && deckById[card.deckId].subject;
  const tiers = [pool.filter((c) => c.deckId === card.deckId), pool.filter((c) => deckById[c.deckId] && deckById[c.deckId].subject === subj), pool];
  const seen = new Set([key]); const distractors = [];
  for (const tier of tiers) {
    for (const c of shuffle(tier)) { const k = norm(c.back); if (!seen.has(k)) { seen.add(k); distractors.push(c.back); } if (distractors.length >= 3) break; }
    if (distractors.length >= 3) break;
  }
  return shuffle([card.back, ...distractors]);
};

function Fireworks() {
  const bursts = useRef([{ x: 28, y: 40, d: 0 }, { x: 72, y: 34, d: 0.16 }, { x: 50, y: 60, d: 0.32 }]).current;
  const colors = ["#ff5a5f", "#ffb400", "#37d67a", "#4dabf7", "#b197fc", "#ff8cc6", "#ffe14d"];
  const parts = useRef(bursts.map(() => Array.from({ length: 22 }).map((_, i) => {
    const ang = (i / 22) * Math.PI * 2 + Math.random() * 0.35;
    const dist = 55 + Math.random() * 60;
    return { dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, c: colors[Math.floor(Math.random() * colors.length)], s: 6 + Math.random() * 6 };
  }))).current;
  return (
    <div className="rv-fx" aria-hidden="true">
      {bursts.map((b, bi) => (
        <div key={bi} className="rv-fx-burst" style={{ left: b.x + "%", top: b.y + "%" }}>
          {parts[bi].map((p, i) => (
            <span key={i} className="rv-fx-p" style={{ "--dx": p.dx + "px", "--dy": p.dy + "px", width: p.s, height: p.s, background: p.c, animationDelay: b.d + "s" }} />
          ))}
        </div>
      ))}
    </div>
  );
}

function StudyView({ card, session, deckById, allCards, onGrade, onExit, accent }) {
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState("");
  const [choice, setChoice] = useState(null);
  const [picks, setPicks] = useState([]);
  const [options, setOptions] = useState([]);
  const [spellHint, setSpellHint] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [micMsg, setMicMsg] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const inputRef = useRef(null);
  const recRef = useRef(null);

  const norm = (str) => (str || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const acceptable = (back) => {
    const out = new Set();
    const addAns = (t) => { const n = norm(t); if (n) out.add(n); };
    addAns(back); addAns(back.split("(")[0]);
    back.split(/\/|,| or /i).forEach(addAns);
    return out;
  };

  useEffect(() => {
    setRevealed(false); setTyped(""); setChoice(null); setPicks([]); setSpellHint(false);
    setHeard(""); setListening(false); setMicMsg(""); setHintLevel(0);
    if (card && (card.kind === "letter" || card.kind === "hear")) setOptions(shuffle([...(card.answers || []), ...(card.wrong || [])]));
    else if (card && session.answer === "quiz") setOptions(makeOptions(card, allCards, deckById, norm));
    if (card && card.kind === "hear") speakLetter(card.front);
    if (card && !card.kind && session.answer === "type") setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
    return () => { try { if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel(); if (recRef.current && recRef.current.abort) recRef.current.abort(); } catch (e) {} };
  }, [session.pos, card && card.id, session.answer]);

  useEffect(() => {
    const onKey = (e) => {
      if (!card) return;
      if (!revealed && session.answer === "flip" && (e.code === "Space" || e.key === "Enter")) { e.preventDefault(); setRevealed(true); }
      else if (revealed && ["1", "2", "3", "4"].includes(e.key)) onGrade([null, 1, 3, 4, 5][Number(e.key)]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, card, session, onGrade]);

  useEffect(() => { if (!card) playFanfare(); }, [card]);

  if (!card) {
    const doneColor = accent || (session.mixed ? "#f2b134" : subjectByKey(deckById[session.deckId] && deckById[session.deckId].subject).color);
    return (
      <div className="rv-page rv-done" style={{ "--sc": "var(--gold)" }}>
        <Fireworks />
        <div className="rv-done-check"><Check size={34} strokeWidth={2.5} /></div>
        <h2>Session complete</h2>
        <p>{session.done} answer{session.done !== 1 ? "s" : ""} - {session.again} needed another look</p>
        <button className="rv-btn rv-btn-primary" onClick={onExit}><ChevronLeft size={16} /> {session.mixed ? "Back to subjects" : "Back to decks"}</button>
      </div>
    );
  }

  const subject = subjectByKey(deckById[card.deckId] && deckById[card.deckId].subject);
  const remaining = session.queue.length - session.pos;
  const progress = (session.pos / session.queue.length) * 100;
  const dname = (deckById[card.deckId] && deckById[card.deckId].name) || "";
  const label = `${session.mixed ? "Mixed - " : ""}${subject.name} - ${dname}${session.mode === "cram" ? " - cram" : ""}`;
  const isLetter = card.kind === "letter";
  const isSay = card.kind === "say";
  const isHear = card.kind === "hear";
  const special = isLetter || isSay || isHear;
  const answersSet = card.answers || [];
  const correctLetter = picks.length === answersSet.length && picks.every((p) => answersSet.includes(p));
  const typeLevel = session.answer === "type" ? matchLevel(typed, card.back) : null;
  const sayLetter = (card.front || "").toLowerCase();
  const sayWordOk = isSay && !!heard && heard.split(/[^a-z]+/i).some((w) => w && w.toLowerCase().startsWith(sayLetter));
  const correct = isLetter ? correctLetter
    : isHear ? answersSet.includes(choice)
    : isSay ? sayWordOk
    : session.answer === "type" ? typeLevel === "exact"
    : session.answer === "quiz" ? norm(choice) === norm(card.back) : null;

  const cardYear = (deckById[card.deckId] || {}).year;
  const isYoung = cardYear === "reception" || cardYear === "y1";
  const celebrate = revealed && correct === true;
  const gradeButtons = (
    <div className="rv-grades">
      <button className="rv-grade g-again" onClick={() => onGrade(1)}><b>Again</b><small>{fmtNext(0)}</small></button>
      <button className="rv-grade g-hard" onClick={() => onGrade(3)}><b>Hard</b><small>{fmtNext(schedule(card, 3).interval)}</small></button>
      <button className="rv-grade g-good" onClick={() => onGrade(4)}><b>Good</b><small>{fmtNext(schedule(card, 4).interval)}</small></button>
      <button className="rv-grade g-easy" onClick={() => onGrade(5)}><b>Easy</b><small>{fmtNext(schedule(card, 5).interval)}</small></button>
    </div>
  );
  const nextButton = (
    <button className="rv-btn rv-btn-primary rv-next" onClick={() => onGrade(correct === false ? 1 : 4)}><Play size={16} /> Next</button>
  );
  const grades = isYoung ? nextButton : gradeButtons;

  const maskAnswer = (t) => (t || "").split(/\s+/).map((w) => w ? w[0] + "·".repeat(Math.max(0, w.length - 1)) : "").join(" ");
  const hh = String(card.id || card.front || "").split("").reduce((a, c) => ((a * 31 + c.charCodeAt(0)) >>> 0), 7);
  const rot = (arr) => arr.length ? arr.map((_, i) => arr[(i + (hh % arr.length)) % arr.length]) : arr;
  const firstUp = (t) => (t || "").trim().charAt(0).toUpperCase();
  const lastUp = (t) => { const m = (t || "").replace(/[^a-z]/gi, ""); return m ? m[m.length - 1].toUpperCase() : ""; };
  const wordInfo = (t) => { const w = (t || "").trim().split(/\s+/).filter(Boolean); if (w.length > 1) return w.length + " words"; const n = (t || "").replace(/[^a-z0-9]/gi, "").length; return n + " letter" + (n === 1 ? "" : "s"); };
  const isVowel = (c) => "aeiou".includes(String(c || "").toLowerCase());
  const vowelCount = (t) => ((t || "").match(/[aeiou]/gi) || []).length;
  let hints = [];
  if (isLetter) {
    hints = [
      { t: <>{answersSet.length === 1 ? "Only 1 letter fits" : answersSet.length + " letters fit"}</> },
      { t: <>One that works: &quot;{answersSet[0]}&quot;</> },
      { t: <>Makes a word like &quot;{card.front.replace("_", answersSet[0] || "")}&quot;</> },
    ];
  } else if (isSay) {
    hints = [
      { t: <>Try a word like &quot;{maskAnswer(card.say)}&quot;</> },
      { t: <>It could start &quot;{(card.say || "").slice(0, 2)}…&quot;</> },
      { t: <>Example: {card.say}</> },
      { t: <>{(card.say || "").length} letters long</> },
    ];
  } else if (isHear) {
    hints = [{ a: "5050" }, ...rot([
      { t: <>It&apos;s a {isVowel(card.front) ? "vowel" : "consonant"}</> },
      { t: <>The sound at the start of &quot;{card.say}&quot;</> },
    ])];
  } else if (session.answer === "quiz") {
    hints = [{ a: "5050" }, ...rot([
      { t: <>Starts with &quot;{firstUp(card.back)}&quot;</> },
      { t: <>{wordInfo(card.back)}</> },
      { t: <>Ends with &quot;{lastUp(card.back)}&quot;</> },
      { t: <>First &amp; last: {firstUp(card.back)}…{lastUp(card.back)}</> },
    ])];
  } else {
    hints = rot([
      { t: <>Starts with &quot;{firstUp(card.back)}&quot;</> },
      { t: <>{wordInfo(card.back)}</> },
      { t: <>Looks like: {maskAnswer(card.back)}</> },
      { t: <>Ends with &quot;{lastUp(card.back)}&quot;</> },
      { t: <>First &amp; last: {firstUp(card.back)}…{lastUp(card.back)}</> },
      { t: <>{vowelCount(card.back)} vowel{vowelCount(card.back) === 1 ? "" : "s"}</> },
    ]);
  }
  const shownHints = hints.slice(0, hintLevel);
  const has5050 = shownHints.some((h) => h.a === "5050");
  const quizHideIdx = (has5050 && !special && session.answer === "quiz") ? options.findIndex((o) => norm(o) !== norm(card.back)) : -1;
  const hearHideIdx = (has5050 && isHear) ? options.findIndex((o) => !answersSet.includes(o)) : -1;
  const hintArea = revealed ? null : (
    <div className="rv-hintwrap">
      {shownHints.map((h, i) => <div key={i} className="rv-qhint"><Lightbulb size={14} /> {h.t ? h.t : "One wrong answer removed"}</div>)}
      {hintLevel < hints.length && <button type="button" className="rv-hintbtn" onClick={() => setHintLevel((n) => n + 1)}><Lightbulb size={14} /> {hintLevel === 0 ? "Hint" : "Another hint"}</button>}
    </div>
  );

  const checkTyped = () => {
    if (!typed.trim()) return;
    if (matchLevel(typed, card.back) === "close") setSpellHint(true);
    else setRevealed(true);
  };

  const startListen = () => {
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) { setMicMsg("This browser can't use the mic — try Chrome or Edge, or say it out loud and tap Reveal."); return; }
    if (typeof window !== "undefined" && window.isSecureContext === false) {
      setMicMsg("The mic only works when the page is opened over https or http://localhost — not from a file. For now, say it out loud and tap Reveal.");
      return;
    }
    try {
      const rec = new SR(); recRef.current = rec;
      rec.lang = "en-GB"; rec.interimResults = true; rec.maxAlternatives = 3; rec.continuous = false;
      let got = false;
      rec.onresult = (e) => {
        let txt = "";
        for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
        txt = txt.toLowerCase().trim();
        if (txt) { got = true; setHeard(txt); }
      };
      rec.onerror = (ev) => {
        setListening(false);
        const code = ev && ev.error;
        if (code === "no-speech") setMicMsg("Didn't catch that — tap and say the sound clearly.");
        else if (code === "audio-capture") setMicMsg("No microphone found. Check it's connected.");
        else if (code === "not-allowed" || code === "service-not-allowed") setMicMsg("Mic blocked. Allow the microphone, and open the app via https or http://localhost (not a file).");
        else if (code === "network") setMicMsg("The mic needs an internet connection.");
        else setMicMsg("Mic error (" + (code || "unknown") + "). Say it out loud and tap Reveal.");
      };
      rec.onend = () => { setListening(false); if (got) setRevealed(true); };
      setMicMsg(""); setHeard(""); setListening(true); rec.start();
    } catch (e) { setListening(false); setMicMsg("Couldn't start the mic. Say it out loud and tap Reveal."); }
  };

  return (
    <div className="rv-page rv-study" style={{ "--sc": "var(--gold)" }}>
      {celebrate && <Fireworks />}
      <div className="rv-study-top">
        <button className="rv-icon" onClick={onExit} title="End session"><X size={18} /></button>
        <div className="rv-progress"><div className="rv-progress-bar" style={{ width: `${progress}%` }} /></div>
        <div className="rv-remain">{remaining} left</div>
      </div>
      <div className="rv-deck-label">{label}</div>

      {isLetter && (<>
        <div className="rv-prompt">
          <span className="rv-face-tag">Missing letter</span>
          <div className="rv-blankword">
            {card.front.split("").map((ch, idx) => ch === "_"
              ? <span key={idx} className={`rv-blank ${revealed ? (correct ? "ok" : "no") : ""}`}>_</span>
              : <span key={idx}>{ch}</span>)}
          </div>
          <span className="rv-letterhint">Tap every letter that makes a real word</span>
        </div>
        <div className="rv-letters">
          {options.map((L, i) => {
            const isAns = (card.answers || []).includes(L);
            const sel = picks.includes(L);
            const st = revealed ? (isAns ? "right" : sel ? "wrong" : "dim") : (sel ? "sel" : "");
            return <button key={i} type="button" className={`rv-letter ${st}`} disabled={revealed} onClick={() => setPicks((p) => p.includes(L) ? p.filter((x) => x !== L) : [...p, L])}>{L}</button>;
          })}
        </div>
        {hintArea}
        {!revealed ? (
          <button className="rv-btn rv-btn-primary rv-reveal" disabled={picks.length === 0} onClick={() => setRevealed(true)}><Check size={16} /> Check</button>
        ) : (<>
          <div className={`rv-answerbox ${correct ? "ok" : "no"}`}>
            <div className="rv-answerbox-status">{correct ? <><Check size={16} /> Correct!</> : <><X size={16} /> Not quite</>}</div>
            <div className="rv-answerbox-ans">{answersSet.length === 1 ? "Only one fits: " : "These work: "}{answersSet.map((l) => card.front.replace("_", l)).join(", ")}</div>
          </div>
          {grades}
        </>)}
      </>)}

      {isSay && (<>
        <div className="rv-prompt">
          <span className="rv-face-tag">Say a word</span>
          <div className="rv-bigletter">{card.front}</div>
          <span className="rv-letterhint">Say a word that begins with this letter</span>
        </div>
        {!revealed ? (<>
          <button className="rv-btn rv-btn-primary rv-reveal" onClick={startListen} disabled={listening}><Mic size={16} /> {listening ? "Listening..." : "Tap and say a word"}</button>
          {micMsg && <div className="rv-spellhint"><Mic size={15} /> {micMsg}</div>}
          <button type="button" className="rv-showans" onClick={() => setRevealed(true)}>Show an example</button>
          {hintArea}
        </>) : (<>
          <div className={`rv-answerbox ${correct ? "ok" : "no"}`}>
            <div className="rv-answerbox-status">{correct ? <><Check size={16} /> Great - that begins with "{card.front}"!</> : <><X size={16} /> {heard ? `That doesn't begin with "${card.front}"` : `Say a word beginning with "${card.front}"`}</>}</div>
            {heard && <div className="rv-answerbox-you">We heard: "{heard}"</div>}
            <div className="rv-answerbox-ans">Example: {card.say}</div>
          </div>
          {grades}
        </>)}
      </>)}

      {isHear && (<>
        <div className="rv-prompt">
          <span className="rv-face-tag">Listen</span>
          <button type="button" className="rv-playbtn" onClick={() => speakLetter(card.front)} title="Play the sound"><Volume2 size={34} /></button>
          <span className="rv-letterhint">Which letter did you hear?</span>
        </div>
        <div className="rv-letters">
          {options.map((L, i) => {
            const isAns = answersSet.includes(L);
            const st = !revealed ? (i === hearHideIdx ? "dim" : choice === L ? "sel" : "") : isAns ? "right" : L === choice ? "wrong" : "dim";
            return <button key={i} type="button" className={`rv-letter ${st}`} disabled={revealed || i === hearHideIdx} onClick={() => { setChoice(L); setRevealed(true); }}>{L}</button>;
          })}
        </div>
        {hintArea}
        {revealed && (<>
          <div className={`rv-answerbox ${correct ? "ok" : "no"}`}>
            <div className="rv-answerbox-status">{correct ? <><Check size={16} /> Yes - {card.front}</> : <><X size={16} /> It was {card.front}</>}</div>
          </div>
          {grades}
        </>)}
      </>)}

      {!special && session.answer === "flip" && (<>
        <div className="rv-scene" onClick={() => setRevealed((r) => !r)}>
          <div className={`rv-card ${revealed ? "is-flipped" : ""}`}>
            <div className="rv-face rv-front"><span className="rv-face-tag">Prompt</span><div className="rv-face-text">{card.front}</div><span className="rv-hint">tap to reveal - space</span></div>
            <div className="rv-face rv-back"><span className="rv-face-tag">Answer</span><div className="rv-face-text">{card.back}</div></div>
          </div>
        </div>
        {hintArea}
        {revealed ? grades : <button className="rv-btn rv-btn-primary rv-reveal" onClick={() => setRevealed(true)}><RotateCcw size={16} /> Reveal answer</button>}
      </>)}

      {!special && session.answer === "type" && (<>
        <div className="rv-prompt"><span className="rv-face-tag">Prompt</span><div className="rv-prompt-text">{card.front}</div></div>
        {!revealed ? (<>
          <div className="rv-typearea">
            <input ref={inputRef} className="rv-input" placeholder="Type your answer" value={typed} onChange={(e) => { setTyped(e.target.value); setSpellHint(false); }} onKeyDown={(e) => { if (e.key === "Enter") checkTyped(); }} />
            <button className="rv-btn rv-btn-primary" disabled={!typed.trim()} onClick={checkTyped}>Check</button>
          </div>
          {hintArea}
          {spellHint && <div className="rv-spellhint"><RotateCcw size={15} /> Close! Check your spelling and try again.</div>}
          {spellHint && <button type="button" className="rv-showans" onClick={() => setRevealed(true)}>Show me the answer</button>}
        </>) : (<>
          <div className={`rv-answerbox ${typeLevel === "exact" ? "ok" : typeLevel === "close" ? "warn" : "no"}`}>
            <div className="rv-answerbox-status">{typeLevel === "exact" ? <><Check size={16} /> Correct</> : typeLevel === "close" ? <><RotateCcw size={16} /> Almost - watch the spelling</> : <><X size={16} /> Not quite</>}</div>
            {typeLevel !== "exact" && <div className="rv-answerbox-you">You typed: {typed.trim() || "(nothing)"}</div>}
            <div className="rv-answerbox-ans">Answer: {card.back}</div>
          </div>
          {grades}
        </>)}
      </>)}

      {!special && session.answer === "quiz" && (<>
        <div className="rv-prompt"><span className="rv-face-tag">Question</span><div className="rv-prompt-text">{card.front}</div></div>
        <div className="rv-options">
          {options.map((opt, i) => {
            const state = !revealed ? (i === quizHideIdx ? "dim" : "") : norm(opt) === norm(card.back) ? "right" : norm(opt) === norm(choice) ? "wrong" : "dim";
            return <button key={i} type="button" className={`rv-option ${state}`} disabled={revealed || i === quizHideIdx} onClick={() => { setChoice(opt); setRevealed(true); }}>{opt}</button>;
          })}
        </div>
        {hintArea}
        {revealed && grades}
      </>)}
    </div>
  );
}

/* ================= MANAGE ================= */
function ManageView({ deck, subject, cards, onAdd, onAddLetter, onDelete, onBack, onExport, accent }) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const frontRef = useRef(null);
  const [cardType, setCardType] = useState("qa");
  const [pattern, setPattern] = useState("");
  const [lcorrect, setLcorrect] = useState("");
  const [lwrong, setLwrong] = useState("");
  const submit = () => {
    if (!front.trim() || !back.trim()) return;
    onAdd(deck.id, front, back); setFront(""); setBack(""); frontRef.current?.focus();
  };
  const submitLetter = () => {
    if (!pattern.includes("_") || !lcorrect.trim()) return;
    onAddLetter(deck.id, pattern, lcorrect, lwrong);
    setPattern(""); setLcorrect(""); setLwrong("");
  };
  return (
    <div className="rv-page" style={{ "--sc": "var(--gold)" }}>
      <header className="rv-head">
        <button className="rv-icon" onClick={onBack}><ChevronLeft size={18} /></button>
        <div className="rv-subject-title">
          <span className="rv-subject-chip"><subject.Icon size={15} /></span>
          <h2 className="rv-title rv-title-sm">{deck.name}</h2>
          <YearBadge year={deck.year} />
        </div>
        <button className="rv-btn rv-btn-ghost rv-sm" onClick={onExport}><Download size={15} /> Share</button>
      </header>

      <div className="rv-addcard">
        <div className="rv-seg rv-cardtype">
          <button type="button" className={"rv-seg-btn" + (cardType === "qa" ? " on" : "")} onClick={() => setCardType("qa")}>Question &amp; answer</button>
          <button type="button" className={"rv-seg-btn" + (cardType === "letter" ? " on" : "")} onClick={() => setCardType("letter")}>Missing letter</button>
        </div>
        {cardType === "qa" ? (
          <>
            <textarea ref={frontRef} className="rv-input" rows={2} placeholder="Front — the question or prompt"
              value={front} onChange={(e) => setFront(e.target.value)} />
            <textarea className="rv-input" rows={2} placeholder="Back — the answer"
              value={back} onChange={(e) => setBack(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(); }} />
            <button className="rv-btn rv-btn-primary" onClick={submit}><Plus size={16} /> Add card</button>
          </>
        ) : (
          <>
            <input className="rv-input" placeholder="Word with a gap, e.g. b_t" value={pattern} onChange={(e) => setPattern(e.target.value)} />
            <input className="rv-input" placeholder="Letters that work, e.g. a e i u" value={lcorrect} onChange={(e) => setLcorrect(e.target.value)} />
            <input className="rv-input" placeholder="Letters that don't work, e.g. z x" value={lwrong} onChange={(e) => setLwrong(e.target.value)} />
            <button className="rv-btn rv-btn-primary" disabled={!pattern.includes("_") || !lcorrect.trim()} onClick={submitLetter}><Plus size={16} /> Add card</button>
          </>
        )}
      </div>

      <div className="rv-cardlist">
        {cards.length === 0 ? (
          <div className="rv-empty rv-empty-sm"><BookOpen size={30} strokeWidth={1.4} /><p>Add your first card above.</p></div>
        ) : cards.map((c) => (
          <div className="rv-cardrow" key={c.id}>
            <div className="rv-cardrow-text"><span className="rv-cardrow-front">{c.front}</span><span className="rv-cardrow-back">{c.back}</span></div>
            <div className="rv-cardrow-side">
              <span className="rv-cardrow-next">{c.lastReviewed ? `next: ${fmtNext(c.interval)}` : "new"}</span>
              <button className="rv-icon rv-icon-danger" onClick={() => onDelete(c.id)}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================= MODALS ================= */
function Backdrop({ children, onClose }) {
  return <div className="rv-backdrop" onClick={onClose}><div className="rv-modal" onClick={(e) => e.stopPropagation()}>{children}</div></div>;
}
function NewDeckModal({ subject, defaultYear, onClose, onCreate }) {
  const [name, setName] = useState("");
  const [year, setYear] = useState(defaultYear || "y1");
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return (
    <Backdrop onClose={onClose}>
      <h3 className="rv-modal-title">New {subject?.name} deck</h3>
      <input ref={ref} className="rv-input" placeholder="e.g. Chapter 4 — Cells" value={name}
        onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name.trim() && onCreate(name, year)} />
      <label className="rv-field-label">Year group / age</label>
      <div className="rv-select-wrap rv-select-block">
        <select value={year} onChange={(e) => setYear(e.target.value)}>
          {YEARS.map((y) => <option key={y.key} value={y.key}>{y.name} · age {y.age} · {y.stage}</option>)}
        </select>
        <ChevronDown size={16} className="rv-select-arrow" />
      </div>
      <div className="rv-modal-actions">
        <button className="rv-btn rv-btn-ghost" onClick={onClose}>Cancel</button>
        <button className="rv-btn rv-btn-primary" disabled={!name.trim()} onClick={() => onCreate(name, year)}>Create</button>
      </div>
    </Backdrop>
  );
}
function ExportModal({ text, onClose, onCopied }) {
  return (
    <Backdrop onClose={onClose}>
      <h3 className="rv-modal-title">Share this deck</h3>
      <p className="rv-modal-sub">Copy this and send it to a classmate. They paste it into Import to get the same cards.</p>
      <textarea className="rv-input rv-code" rows={7} readOnly value={text} onFocus={(e) => e.target.select()} />
      <div className="rv-modal-actions">
        <button className="rv-btn rv-btn-ghost" onClick={onClose}>Close</button>
        <button className="rv-btn rv-btn-primary" onClick={() => { navigator.clipboard?.writeText(text); onCopied(); }}><Download size={15} /> Copy</button>
      </div>
    </Backdrop>
  );
}
function ImportModal({ subject, onClose, onImport }) {
  const [text, setText] = useState("");
  return (
    <Backdrop onClose={onClose}>
      <h3 className="rv-modal-title">Import into {subject?.name}</h3>
      <p className="rv-modal-sub">Paste deck text a classmate shared. It joins the year group you're viewing.</p>
      <textarea className="rv-input rv-code" rows={7} placeholder='{ "name": "...", "cards": [...] }' value={text} onChange={(e) => setText(e.target.value)} />
      <div className="rv-modal-actions">
        <button className="rv-btn rv-btn-ghost" onClick={onClose}>Cancel</button>
        <button className="rv-btn rv-btn-primary" disabled={!text.trim()} onClick={() => onImport(text)}><Upload size={15} /> Import</button>
      </div>
    </Backdrop>
  );
}
function ConfirmModal({ title, message, confirmLabel, onConfirm, onClose }) {
  return (
    <Backdrop onClose={onClose}>
      <h3 className="rv-modal-title">{title}</h3>
      <p className="rv-modal-sub">{message}</p>
      <div className="rv-modal-actions">
        <button className="rv-btn rv-btn-ghost" onClick={onClose}>Cancel</button>
        <button className="rv-btn rv-btn-danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Backdrop>
  );
}

/* ================= PROGRESS / STATS ================= */
function StatsView({ data, onBack }) {
  const log = data.log || {};
  const cards = data.cards;
  const streak = computeStreak(log);
  const reviewsToday = log[todayKey()] || 0;
  const totalReviews = Object.values(log).reduce((a, b) => a + b, 0);
  const daysStudied = Object.keys(log).filter((k) => log[k] > 0).length;
  const total = cards.length;
  const fresh = cards.filter((c) => !c.lastReviewed).length;
  const mastered = cards.filter((c) => c.lastReviewed && c.interval >= 21).length;
  const learning = total - fresh - mastered;
  const pct = (n) => (total ? (n / total) * 100 : 0);

  const perf = data.perf || {};
  const bySub = {};
  data.decks.forEach((d) => {
    const cs = cards.filter((c) => c.deckId === d.id);
    if (!bySub[d.subject]) bySub[d.subject] = { total: 0, mastered: 0, studied: 0 };
    bySub[d.subject].total += cs.length;
    bySub[d.subject].studied += cs.filter((c) => c.lastReviewed).length;
    bySub[d.subject].mastered += cs.filter((c) => c.lastReviewed && c.interval >= 21).length;
  });
  const ranked = Object.entries(bySub)
    .filter(([, v]) => v.studied > 0)
    .map(([key, v]) => ({ key, ...v, score: Math.round((v.mastered / v.studied) * 100), acc: perf[key] && perf[key].total ? Math.round((perf[key].correct / perf[key].total) * 100) : null }))
    .sort((a, b) => b.score - a.score || b.studied - a.studied);
  const strongest = ranked[0], weakest = ranked[ranked.length - 1];

  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const c = log[todayKey(d)] || 0; days.push({ c, level: c === 0 ? 0 : c < 5 ? 1 : c < 15 ? 2 : 3 }); }

  return (
    <div className="rv-page">
      <header className="rv-head">
        <button className="rv-icon" onClick={onBack}><ChevronLeft size={18} /></button>
        <h2 className="rv-title rv-title-sm">Your progress</h2>
        <span style={{ width: 38 }} />
      </header>

      <div className="rv-streak">
        <div className="rv-streak-flame"><Flame size={30} /></div>
        <div>
          <div className="rv-streak-num">{streak}</div>
          <div className="rv-streak-label">day{streak !== 1 ? "s" : ""} in a row{reviewsToday > 0 ? " - studied today" : streak > 0 ? " - study today to keep it going" : ""}</div>
        </div>
      </div>

      <div className="rv-statgrid">
        <div className="rv-stat"><div className="rv-stat-num">{reviewsToday}</div><div className="rv-stat-cap">reviewed today</div></div>
        <div className="rv-stat"><div className="rv-stat-num">{totalReviews}</div><div className="rv-stat-cap">reviews all-time</div></div>
        <div className="rv-stat"><div className="rv-stat-num">{daysStudied}</div><div className="rv-stat-cap">days studied</div></div>
      </div>

      <h3 className="rv-stat-h">Last 14 days</h3>
      <div className="rv-heat">
        {days.map((d, i) => <span key={i} className={`rv-heat-cell lvl-${d.level}`} title={`${d.c} reviews`} />)}
      </div>

      <h3 className="rv-stat-h">Card mastery</h3>
      {total === 0 ? (
        <p className="rv-stat-empty">No cards yet. Add or load some decks, then study to watch your progress build up.</p>
      ) : (
        <>
          <div className="rv-mbar">
            {mastered > 0 && <span className="rv-mseg seg-mastered" style={{ width: `${pct(mastered)}%` }} />}
            {learning > 0 && <span className="rv-mseg seg-learning" style={{ width: `${pct(learning)}%` }} />}
            {fresh > 0 && <span className="rv-mseg seg-new" style={{ width: `${pct(fresh)}%` }} />}
          </div>
          <div className="rv-mlegend">
            <span><i className="dot seg-mastered" /> Mastered {mastered}</span>
            <span><i className="dot seg-learning" /> Learning {learning}</span>
            <span><i className="dot seg-new" /> New {fresh}</span>
          </div>
        </>
      )}

      <h3 className="rv-stat-h">Subject strength</h3>
      {ranked.length === 0 ? (
        <p className="rv-stat-empty">Study some cards and your strongest and weakest subjects will appear here.</p>
      ) : (
        <>
          {ranked.length >= 2 && (
            <div className="rv-strengthsummary">
              <span className="rv-spill up"><TrendingUp size={14} /> Strongest: {subjectByKey(strongest.key).name}</span>
              <span className="rv-spill down"><TrendingDown size={14} /> Focus on: {subjectByKey(weakest.key).name}</span>
            </div>
          )}
          <div className="rv-subjstats">
            {ranked.map((r, i) => {
              const sub = subjectByKey(r.key);
              const band = r.score >= 70 ? "str-hi" : r.score >= 40 ? "str-mid" : "str-lo";
              const tag = ranked.length >= 2 && i === 0 ? "strong" : ranked.length >= 2 && i === ranked.length - 1 ? "weak" : null;
              return (
                <div className="rv-strengthrow" key={r.key}>
                  <div className="rv-strengthrow-top">
                    <span className="rv-strengthrow-name">{sub.name}{tag === "strong" && <span className="rv-tag tag-strong">Strongest</span>}{tag === "weak" && <span className="rv-tag tag-weak">Focus here</span>}</span>
                    <span className="rv-strengthrow-val">{r.score}%</span>
                  </div>
                  <div className="rv-strengthbar"><span className={band} style={{ width: `${r.score}%` }} /></div>
                  <div className="rv-strengthrow-sub">{r.studied} studied - {r.mastered} mastered{r.acc !== null ? ` - ${r.acc}% recalled` : ""}</div>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p className="rv-foot">Strength is the share of a subject's studied cards you've mastered. Recall % shows how often you get its cards right.</p>
    </div>
  );
}

/* ================= STYLES ================= */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;600;700;800&family=Nunito:wght@400;600;700;800&family=Poppins:wght@400;500;600;700&family=Quicksand:wght@400;500;600;700&family=Baloo+2:wght@500;600;700&display=swap');

.rv-root{
  --bg:#14162a; --surface:#1e2138; --surface2:#2a2e4d; --line:#343a63;
  --text:#e9eaf4; --muted:#9aa0c8;
  --paper:#f4efe1; --paper2:#ece4d2; --paper-line:#d8ccb0; --paper-ink:#2c2a24;
  --gold:#f2b134; --gold-ink:#3a2c07; --sc:#f2b134;
  --again:#f0655f; --hard:#e6a23c; --good:#57c08a; --easy:#5e8bef;
  --font-d:'Lexend',system-ui,sans-serif; --font-b:'Lexend',system-ui,sans-serif;
  font-family:var(--font-b); color:var(--text);
  background:radial-gradient(120% 90% at 50% -10%,#1c2140 0%,var(--bg) 55%);
  min-height:100vh; min-height:100dvh; width:100%; box-sizing:border-box;
}
.rv-root *{box-sizing:border-box;}

/* ===== KID-FRIENDLY THEME (Reception - Year 2) ===== */
.rv-root.rv-kids{
  --bg:#d8f1eb; --surface:#ffffff; --surface2:#eefaf7; --line:#c7e8e0;
  --text:#33324a; --muted:#7b7e9e;
  --paper:#fffdf7; --paper2:#fff4e0; --paper-line:#ffe1b0; --paper-ink:#3a3320;
  --gold:#7c5cff; --gold-ink:#241263; --sc:#7c5cff;
  --again:#ff7a7a; --hard:#ffb44d; --good:#3fce8f; --easy:#5aa9ff;
  --font-d:'Lexend',system-ui,sans-serif; --font-b:'Lexend',system-ui,sans-serif;
  background:#d8f1eb;
}
.rv-kids .rv-title,.rv-kids h1,.rv-kids h2,.rv-kids h3{font-family:var(--font-d);letter-spacing:.3px;}
.rv-kids .rv-btn,.rv-kids .rv-grade,.rv-kids .rv-option,.rv-kids .rv-letter,.rv-kids .rv-seg-btn,.rv-kids .rv-hintbtn{font-family:var(--font-d);}
.rv-kids .rv-btn{border-radius:18px;}
.rv-kids .rv-btn-primary{box-shadow:0 6px 0 color-mix(in srgb,var(--sc) 55%,#7a3f56);border:none;}
.rv-kids .rv-btn-primary:active{transform:translateY(3px);box-shadow:0 3px 0 color-mix(in srgb,var(--sc) 55%,#7a3f56);}
.rv-kids .rv-next{border-radius:22px;font-size:19px;padding:18px;}
.rv-kids .rv-card,.rv-kids .rv-prompt,.rv-kids .rv-answerbox,.rv-kids .rv-face,.rv-kids .rv-subtile,.rv-kids .rv-decktile,.rv-kids .rv-modepick,.rv-kids .rv-voicebox{border-radius:26px;}
.rv-kids .rv-subtile,.rv-kids .rv-decktile{border-width:3px;box-shadow:0 6px 16px rgba(120,80,160,.12);}
.rv-kids .rv-subtile:hover,.rv-kids .rv-decktile:hover{transform:translateY(-3px) scale(1.02);}
.rv-kids .rv-face-tag{background:color-mix(in srgb,var(--sc) 22%,#fff);color:var(--gold-ink);border-radius:999px;font-weight:600;letter-spacing:.6px;}
.rv-kids .rv-letter,.rv-kids .rv-option{border-radius:18px;border-width:2px;font-weight:600;}
.rv-kids .rv-bigletter{font-size:110px;}
.rv-kids .rv-playbtn{width:118px;height:118px;box-shadow:0 8px 0 color-mix(in srgb,var(--sc) 55%,#7a3f56);}
.rv-kids .rv-playbtn:active{transform:scale(.96) translateY(3px);}
.rv-kids .rv-prompt-text,.rv-kids .rv-face-text{font-family:var(--font-d);}
.rv-kids .rv-title-lg{font-size:32px;}
.rv-kids .rv-input{border-radius:16px;border-width:2px;font-size:17px;}
.rv-kids .rv-grade{border-radius:16px;}
.rv-kids .rv-qhint{border-radius:16px;}
/* Kids: subject tiles as round, floating bubbles */
.rv-kids .rv-subjects{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;gap:32px 34px;padding:22px 0 28px;width:min(920px,95vw);margin-left:50%;transform:translateX(-50%);}
.rv-kids .rv-subject{
  flex:0 0 auto;width:var(--bub,140px);aspect-ratio:1/1;padding:calc(var(--bub,140px)*.09);gap:calc(var(--bub,140px)*.02);
  border-radius:50%;flex-direction:column;align-items:center;justify-content:center;text-align:center;overflow:hidden;
  border:1.5px solid rgba(255,255,255,.8);
  background:
    radial-gradient(circle at 50% 122%,color-mix(in srgb,var(--sc) 42%,transparent) 0%,transparent 55%),
    radial-gradient(circle at 50% 46%,rgba(255,255,255,.78) 0%,rgba(255,255,255,.52) 55%,color-mix(in srgb,var(--sc) 30%,rgba(255,255,255,.22)) 88%,color-mix(in srgb,var(--sc) 46%,rgba(255,255,255,.12)) 100%);
  box-shadow:0 7px 16px -6px color-mix(in srgb,var(--sc) 45%,transparent),inset 0 1px 3px rgba(255,255,255,.9),inset 0 -9px 15px -9px color-mix(in srgb,var(--sc) 50%,transparent),inset 0 0 0 2px color-mix(in srgb,var(--sc) 20%,transparent);
  animation:rv-bob 3.6s ease-in-out infinite;
}
.rv-kids .rv-subject::before{content:"";position:absolute;top:24%;left:40%;width:7%;height:7%;border-radius:50%;background:rgba(255,255,255,.85);pointer-events:none;display:block;}
.rv-kids .rv-subject::after{content:"";position:absolute;top:11%;left:18%;width:33%;height:22%;border-radius:50%;background:radial-gradient(circle at 42% 42%,rgba(255,255,255,.96),rgba(255,255,255,0) 72%);transform:rotate(-25deg);pointer-events:none;}
.rv-kids .rv-subject:hover{transform:scale(1.05);animation-play-state:paused;border-color:color-mix(in srgb,var(--sc) 70%,#fff);}
.rv-kids .rv-subject:active{transform:scale(.95);}
.rv-kids .rv-subject-icon{width:50%;height:50%;border-radius:50%;background:color-mix(in srgb,var(--sc) 30%,#fff);color:color-mix(in srgb,var(--sc) 78%,#2a2440);box-shadow:0 3px 8px -3px color-mix(in srgb,var(--sc) 60%,transparent);}
.rv-kids .rv-subject-icon svg{width:58%;height:58%;}
.rv-kids .rv-subject-name{font-size:clamp(13px,2.4vw,20px);line-height:1.05;font-weight:600;}
.rv-kids .rv-subject-meta{display:none;}
.rv-kids .rv-subject:nth-child(2n){animation-duration:4s;animation-delay:-1.2s;}
.rv-kids .rv-subject:nth-child(3n){animation-duration:3.7s;animation-delay:-.6s;}
.rv-kids .rv-subject:nth-child(4n){animation-duration:4.4s;animation-delay:-1.9s;}
.rv-kids .rv-subject:nth-child(5n){animation-duration:3.9s;animation-delay:-2.4s;}
@keyframes rv-bob{0%,100%{translate:0 0;}50%{translate:0 -7px;}}
@media (prefers-reduced-motion: reduce){.rv-kids .rv-subject{animation:none;}}
/* Kids: corner & side decorations */
.rv-decor{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;}
.rv-page{position:relative;z-index:1;}
.rv-dc{position:absolute;display:block;animation:rv-tw 3s ease-in-out infinite;}
.rv-dc-stars{background:var(--dc,#ffd23f);clip-path:polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);filter:drop-shadow(0 2px 3px rgba(60,40,90,.08));}
.rv-dc-hearts{background:var(--dc,#ff8fab);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 29'%3E%3Cpath d='M16 29S2 20 2 10.5C2 5 6 2 10 2c3 0 5 2 6 3 1-1 3-3 6-3 4 0 8 3 8 8.5C30 20 16 29 16 29z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 29'%3E%3Cpath d='M16 29S2 20 2 10.5C2 5 6 2 10 2c3 0 5 2 6 3 1-1 3-3 6-3 4 0 8 3 8 8.5C30 20 16 29 16 29z'/%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-bubbles{border-radius:50%;background:radial-gradient(circle at 32% 30%,rgba(255,255,255,.75),transparent 45%),color-mix(in srgb,var(--dc,#5aa9ff) 50%,transparent);border:1px solid color-mix(in srgb,var(--dc,#5aa9ff) 55%,#fff);opacity:.72;}
.rv-dc-confetti{border-radius:3px;background:var(--dc,#8b6cff);}
.rv-dc-flowers{background:var(--dc,#ff8fab);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='black'%3E%3Ccircle cx='16' cy='8' r='6'/%3E%3Ccircle cx='16' cy='24' r='6'/%3E%3Ccircle cx='8' cy='16' r='6'/%3E%3Ccircle cx='24' cy='16' r='6'/%3E%3Ccircle cx='16' cy='16' r='5'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='black'%3E%3Ccircle cx='16' cy='8' r='6'/%3E%3Ccircle cx='16' cy='24' r='6'/%3E%3Ccircle cx='8' cy='16' r='6'/%3E%3Ccircle cx='24' cy='16' r='6'/%3E%3Ccircle cx='16' cy='16' r='5'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-moons{background:var(--dc,#ffd23f);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M21 4a12 12 0 1 0 6 21A10 10 0 0 1 21 4z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M21 4a12 12 0 1 0 6 21A10 10 0 0 1 21 4z'/%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-notes{background:var(--dc,#8b6cff);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M13 5l10-2v5l-8 1.6V22a5 5 0 1 1-3-4.6z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M13 5l10-2v5l-8 1.6V22a5 5 0 1 1-3-4.6z'/%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-sparkles{background:var(--dc,#8b6cff);clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);}
.rv-dc-diamonds{background:var(--dc,#5aa9ff);clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);}
.rv-dc-triangles{background:var(--dc,#3fce8f);clip-path:polygon(50% 4%,96% 92%,4% 92%);}
.rv-dc-rings{border-radius:50%;background:transparent;border:3px solid var(--dc,#ff8fab);}
.rv-dc-suns{background:var(--dc,#ffb44d);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='black'%3E%3Ccircle cx='16' cy='16' r='7'/%3E%3Crect x='15' y='0' width='2' height='5' rx='1'/%3E%3Crect x='15' y='27' width='2' height='5' rx='1'/%3E%3Crect x='0' y='15' width='5' height='2' rx='1'/%3E%3Crect x='27' y='15' width='5' height='2' rx='1'/%3E%3Crect x='4' y='4' width='2' height='5' rx='1' transform='rotate(-45 5 6)'/%3E%3Crect x='26' y='23' width='2' height='5' rx='1' transform='rotate(-45 27 25)'/%3E%3Crect x='26' y='4' width='2' height='5' rx='1' transform='rotate(45 27 6)'/%3E%3Crect x='4' y='23' width='2' height='5' rx='1' transform='rotate(45 5 25)'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cg fill='black'%3E%3Ccircle cx='16' cy='16' r='7'/%3E%3Crect x='15' y='0' width='2' height='5' rx='1'/%3E%3Crect x='15' y='27' width='2' height='5' rx='1'/%3E%3Crect x='0' y='15' width='5' height='2' rx='1'/%3E%3Crect x='27' y='15' width='5' height='2' rx='1'/%3E%3Crect x='4' y='4' width='2' height='5' rx='1' transform='rotate(-45 5 6)'/%3E%3Crect x='26' y='23' width='2' height='5' rx='1' transform='rotate(-45 27 25)'/%3E%3Crect x='26' y='4' width='2' height='5' rx='1' transform='rotate(45 27 6)'/%3E%3Crect x='4' y='23' width='2' height='5' rx='1' transform='rotate(45 5 25)'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-clouds{background:var(--dc,#8fc4ff);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 24'%3E%3Cg fill='black'%3E%3Ccircle cx='10' cy='13' r='7'/%3E%3Ccircle cx='19' cy='10' r='8'/%3E%3Ccircle cx='24' cy='14' r='6'/%3E%3Crect x='6' y='13' width='20' height='8' rx='4'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 24'%3E%3Cg fill='black'%3E%3Ccircle cx='10' cy='13' r='7'/%3E%3Ccircle cx='19' cy='10' r='8'/%3E%3Ccircle cx='24' cy='14' r='6'/%3E%3Crect x='6' y='13' width='20' height='8' rx='4'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-leaves{background:var(--dc,#3fce8f);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M28 4C12 4 4 14 4 28c14 0 24-8 24-24z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M28 4C12 4 4 14 4 28c14 0 24-8 24-24z'/%3E%3C/svg%3E") center/contain no-repeat;}
.rv-dc-lightning{background:var(--dc,#ffd23f);-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M18 2L6 18h7l-3 12 14-18h-8z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='black' d='M18 2L6 18h7l-3 12 14-18h-8z'/%3E%3C/svg%3E") center/contain no-repeat;}
.rv-decor span:nth-child(2n){animation-delay:-1.1s;}
.rv-decor span:nth-child(3n){animation-delay:-.7s;}
.rv-decor span:nth-child(5n){animation-delay:-1.9s;}
@keyframes rv-tw{0%,100%{transform:scale(1) rotate(0);opacity:.85;}50%{transform:scale(1.18) rotate(8deg);opacity:.5;}}
@media (prefers-reduced-motion: reduce){.rv-dc{animation:none;}}
/* ===== JUNIOR THEME (Year 3 - Year 4) ===== */
.rv-root.rv-junior{
  --bg:#eef1fc; --surface:#ffffff; --surface2:#f4f6ff; --line:#dfe4f5;
  --text:#2e3350; --muted:#7a819e;
  --paper:#ffffff; --paper2:#f6f7ff; --paper-line:#e4e8f7; --paper-ink:#2e3350;
  --gold:#5b6cff; --gold-ink:#0f1a4d; --sc:#5b6cff;
  --again:#ff6b6b; --hard:#ffa83c; --good:#37c98d; --easy:#5aa9ff;
  --font-d:'Lexend',system-ui,sans-serif; --font-b:'Lexend',system-ui,sans-serif;
  background:#eef1fc;
}
.rv-junior .rv-title,.rv-junior h1,.rv-junior h2,.rv-junior h3{font-family:var(--font-d);}
.rv-junior .rv-btn{border-radius:15px;font-size:15.5px;padding:12px 18px;min-height:46px;}
.rv-junior .rv-card,.rv-junior .rv-prompt,.rv-junior .rv-answerbox,.rv-junior .rv-face,.rv-junior .rv-subject,.rv-junior .rv-modepick,.rv-junior .rv-voicebox,.rv-junior .rv-input,.rv-junior .rv-grade{border-radius:20px;}
/* friendlier, bigger subject cards: icon on top, centred label */
.rv-junior .rv-subjects{grid-template-columns:1fr;gap:12px;}
.rv-junior .rv-subject{flex-direction:row;align-items:center;justify-content:flex-start;text-align:left;gap:16px;padding:15px 20px;min-height:78px;border-width:2px;border-color:color-mix(in srgb,var(--sc) 28%,var(--line));background:color-mix(in srgb,var(--sc) 10%,#fff);box-shadow:0 4px 12px rgba(70,80,140,.08);transition:transform .14s ease,box-shadow .15s;border-radius:26px;}
.rv-junior .rv-subject::before{display:none;}
.rv-junior .rv-subject:hover{transform:translateY(-3px);box-shadow:0 11px 20px rgba(70,80,140,.15);}
.rv-junior .rv-subject:active{transform:translateY(-1px) scale(.995);}
.rv-junior .rv-subject-icon{flex:0 0 auto;width:54px;height:54px;border-radius:50%;background:color-mix(in srgb,var(--sc) 24%,#fff);color:color-mix(in srgb,var(--sc) 82%,#2a2440);box-shadow:0 4px 10px -3px color-mix(in srgb,var(--sc) 55%,transparent);}
.rv-junior .rv-subject-icon svg{width:28px;height:28px;}
.rv-junior .rv-subject-name{flex:1;font-family:var(--font-d);font-size:18.5px;font-weight:700;line-height:1.15;}
.rv-junior .rv-subject-meta{font-size:13px;color:var(--muted);}
.rv-junior .rv-eyebrow{color:var(--sc);}
/* clear keyboard-focus outlines for accessibility */
.rv-junior a:focus-visible,.rv-junior button:focus-visible,.rv-junior input:focus-visible,.rv-junior select:focus-visible{outline:3px solid var(--sc);outline-offset:3px;}
/* ===== LIGHT MODE (standard theme, Year 5+ / all years) ===== */
.rv-root.rv-light{
  --bg:#eef1f8; --surface:#ffffff; --surface2:#f3f5fb; --line:#e0e4f0;
  --text:#1f2540; --muted:#5f6684;
  --paper:#ffffff; --paper2:#f5f7fc; --paper-line:#e6e9f4; --paper-ink:#20263f;
  --gold:#dca02a; --gold-ink:#3a2c07; --sc:#dca02a;
  --again:#e5544e; --hard:#d98a2b; --good:#3bb883; --easy:#4d84e6;
  background:#eef1f8;
}
/* Custom app-colour & background picker */
.rv-colourpanel{display:flex;flex-direction:column;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:16px;}
.rv-colourrow{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;}
.rv-colourbar-label{font-family:var(--font-d);font-size:13.5px;font-weight:600;color:var(--text);min-width:92px;}
.rv-colourpickwrap{display:inline-flex;width:40px;height:32px;border:1px solid var(--line);border-radius:9px;overflow:hidden;cursor:pointer;}
.rv-colourpick{width:150%;height:150%;margin:-8px;border:none;background:none;cursor:pointer;padding:0;}
.rv-swatches{display:flex;gap:9px;flex-wrap:wrap;}
.rv-swatch{width:27px;height:27px;border-radius:50%;border:2px solid rgba(255,255,255,.75);box-shadow:0 1px 4px rgba(0,0,0,.18);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;transition:transform .12s ease;}
.rv-swatch:hover{transform:scale(1.12);}
.rv-icon.is-on{background:var(--gold);color:var(--gold-ink);border-color:var(--gold);}
.rv-settings-h{font-family:var(--font-d);font-size:15px;font-weight:700;color:var(--text);margin:22px 0 4px;letter-spacing:.01em;}
.rv-modetoggle{display:inline-flex;gap:8px;}
.rv-modebtn{display:inline-flex;align-items:center;gap:6px;font-family:var(--font-b);font-weight:600;font-size:13.5px;padding:8px 15px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--muted);cursor:pointer;transition:.15s;}
.rv-modebtn:hover{background:var(--surface2);}
.rv-modebtn.is-on{background:var(--gold);color:var(--gold-ink);border-color:var(--gold);}
.rv-namechips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;}
.rv-namechip{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;overflow:hidden;background:var(--surface2);}
.rv-namechip.is-on{border-color:var(--gold);background:color-mix(in srgb,var(--gold) 16%,var(--surface));}
.rv-namechip-pick{display:inline-flex;align-items:center;gap:5px;font-family:var(--font-b);font-weight:600;font-size:13.5px;color:var(--text);padding:8px 13px;background:none;border:none;cursor:pointer;}
.rv-namechip-x{display:inline-flex;align-items:center;padding:8px 10px 8px 4px;background:none;border:none;color:var(--muted);cursor:pointer;}
.rv-namechip-x:hover{color:var(--again);}
.rv-addname{display:flex;gap:8px;align-items:center;}
.rv-addname .rv-input{flex:1;min-width:0;}
.rv-fontopts{display:flex;flex-wrap:wrap;gap:8px;}
.rv-fontopt{display:inline-flex;align-items:center;gap:5px;font-size:14.5px;font-weight:600;padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface2);color:var(--text);cursor:pointer;transition:.14s;}
.rv-fontopt:hover{background:var(--surface);}
.rv-fontopt.is-on{border-color:var(--gold);background:color-mix(in srgb,var(--gold) 14%,var(--surface));}
.rv-welcome{
  --surface:#ffffff; --surface2:#f5f6fd; --line:#e7e9f5; --text:#28304d; --muted:#6d7396;
  --gold:#6c5ce7; --gold-ink:#ffffff; --sc:#6c5ce7;
  position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;
  min-height:100vh;min-height:100dvh;
  background:linear-gradient(160deg,#eaf0ff 0%,#e7f7f0 46%,#fff3e6 100%);
}
.rv-welcome-blobs{position:absolute;inset:0;pointer-events:none;z-index:0;}
.rv-welcome-blobs .wb{position:absolute;border-radius:50%;filter:blur(40px);opacity:.5;}
.wb1{width:230px;height:230px;background:#7ce0cf;top:-50px;left:-40px;}
.wb2{width:210px;height:210px;background:#ffd28a;bottom:-60px;right:-30px;}
.wb3{width:180px;height:180px;background:#b3a5ff;top:18%;right:-60px;}
.wb4{width:170px;height:170px;background:#ff9db1;bottom:8%;left:-60px;}
.wb5{width:150px;height:150px;background:#8fc4ff;top:-40px;right:28%;}
.rv-welcome-blobs .wstar{position:absolute;width:22px;height:22px;opacity:.9;clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%);}
.ws1{top:13%;left:11%;background:#ff8fab;}
.ws2{bottom:15%;right:13%;background:#3fce8f;width:18px;height:18px;}
.ws3{top:21%;right:20%;background:#ffb44d;width:16px;height:16px;}
.rv-welcome-card{position:relative;z-index:1;width:100%;max-width:430px;background:var(--surface);border:1px solid rgba(255,255,255,.7);border-radius:26px;padding:34px 28px 26px;box-shadow:0 20px 52px rgba(40,40,90,.18);text-align:center;}
.rv-welcome-icon{width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,#7c5cff,#4d9fff);color:#fff;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;box-shadow:0 10px 22px -6px rgba(90,70,220,.5);}
.rv-welcome-title{font-family:var(--font-d);font-size:31px;font-weight:700;margin:0 0 6px;color:var(--text);}
.rv-welcome-sub{color:var(--muted);font-size:15px;margin:0 0 24px;}
.rv-welcome-label{display:block;text-align:left;font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:0 0 6px 2px;}
.rv-welcome-input{width:100%;margin-bottom:18px;font-size:16px;padding:13px 15px;border-radius:14px;}
.rv-welcome-field{margin-bottom:22px;text-align:left;}
.rv-welcome-go{width:100%;justify-content:center;font-size:17px;padding:15px;border-radius:16px;}
.rv-welcome-note{color:var(--muted);font-size:12px;margin:16px 0 0;}
@media (prefers-reduced-motion: no-preference){
  .rv-welcome-blobs .wb{animation:wbfloat 9s ease-in-out infinite;}
  .wb2{animation-duration:11s;} .wb3{animation-duration:10s;} .wb4{animation-duration:12s;} .wb5{animation-duration:8.5s;}
  .rv-welcome-blobs .wstar{animation:wbtwinkle 3s ease-in-out infinite;}
}
@keyframes wbfloat{0%,100%{transform:translate(0,0);}50%{transform:translate(0,-18px);}}
@keyframes wbtwinkle{0%,100%{transform:scale(1) rotate(0);opacity:.9;}50%{transform:scale(1.2) rotate(10deg);opacity:.5;}}
.rv-page{max-width:680px;margin:0 auto;padding:26px 20px 40px;}

.rv-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;}
.rv-eyebrow{font-family:var(--font-d);font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--gold);font-weight:600;}
.rv-title{font-family:var(--font-d);font-weight:700;font-size:34px;letter-spacing:-.02em;margin:2px 0 0;}
.rv-title-sm{font-size:20px;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rv-lede{color:var(--muted);font-size:14.5px;margin:0 0 20px;}
.rv-duepill{display:flex;align-items:center;gap:6px;background:var(--surface);border:1px solid var(--line);color:var(--muted);font-size:13px;font-weight:500;padding:8px 13px;border-radius:999px;white-space:nowrap;}

.rv-subject-title{display:flex;align-items:center;gap:10px;flex:1;min-width:0;}
.rv-subject-chip{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9px;background:color-mix(in srgb,var(--sc) 22%,transparent);color:var(--sc);flex-shrink:0;}

/* year selector */
.rv-yearsel{display:flex;align-items:center;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:10px 13px;margin-bottom:18px;}
.rv-yearsel-label{font-family:var(--font-d);font-size:11px;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);white-space:nowrap;}
.rv-select-wrap{position:relative;flex:1;}
.rv-select-block{margin-bottom:18px;}
.rv-select-wrap select{appearance:none;-webkit-appearance:none;width:100%;background:var(--bg);border:1px solid var(--line);border-radius:10px;color:var(--text);font-family:var(--font-b);font-size:14px;font-weight:500;padding:10px 34px 10px 12px;cursor:pointer;outline:none;transition:border-color .15s;}
.rv-select-wrap select:focus{border-color:var(--sc);}
.rv-select-wrap select option{background:#1e2138;color:#e9eaf4;}
.rv-select-arrow{position:absolute;right:11px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none;}
.rv-field-label{display:block;font-family:var(--font-d);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:0 0 7px;}

.rv-yearbadge{display:inline-flex;align-items:center;font-family:var(--font-d);font-size:10.5px;font-weight:600;letter-spacing:.03em;padding:2px 7px;border-radius:6px;background:color-mix(in srgb,var(--sc) 18%,transparent);color:var(--sc);}

.rv-actions{display:flex;gap:10px;margin-bottom:22px;}
.rv-modepick{display:flex;align-items:center;gap:12px;margin-bottom:18px;}
.rv-modepick-label{font-family:var(--font-d);font-size:11px;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);white-space:nowrap;}
.rv-seg{display:flex;flex:1;background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:3px;gap:3px;}
.rv-seg-btn{flex:1;border:none;background:transparent;color:var(--muted);font-family:var(--font-b);font-weight:600;font-size:13px;padding:8px;border-radius:8px;cursor:pointer;transition:.15s;}
.rv-seg-btn.on{background:var(--sc);color:#141018;}
.rv-seg-btn:not(.on):hover{color:var(--text);}
.rv-subhead{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;}
.rv-subhead .rv-lede{margin:0;}
.rv-linkgroup{display:flex;align-items:center;gap:4px;flex-shrink:0;}
.rv-empty-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;}
.rv-link{background:none;border:none;color:var(--muted);font-family:var(--font-b);font-weight:600;font-size:13.5px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border-radius:9px;white-space:nowrap;transition:color .15s,background .15s;}
.rv-link:hover{color:var(--text);background:var(--surface);}
.rv-subject.selectable{cursor:pointer;}
.rv-subject.is-selected{border-color:var(--sc);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--sc) 55%,transparent);}
.rv-check{position:absolute;top:11px;right:11px;width:22px;height:22px;border-radius:50%;border:2px solid var(--line);background:transparent;display:flex;align-items:center;justify-content:center;color:#141018;transition:.15s;}
.rv-subject.is-selected .rv-check{background:var(--sc);border-color:var(--sc);}
.rv-selbar{position:sticky;bottom:16px;margin-top:20px;display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--surface2);border:1px solid var(--line);border-radius:14px;padding:11px 12px 11px 16px;box-shadow:0 16px 36px -12px rgba(0,0,0,.7);}
.rv-selbar-info{font-family:var(--font-d);font-weight:600;font-size:13.5px;}
.rv-selbar-actions{display:flex;gap:8px;}


.rv-subjects{display:grid;grid-template-columns:1fr;gap:10px;}
.rv-subject{position:relative;display:flex;flex-direction:column;gap:9px;text-align:left;cursor:pointer;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px 16px 15px;transition:transform .13s ease,border-color .15s;overflow:hidden;font-family:var(--font-b);}
.rv-subject::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--sc);opacity:.9;}
.rv-subject:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--sc) 55%,var(--line));}
.rv-subject-icon{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:11px;background:color-mix(in srgb,var(--sc) 20%,transparent);color:var(--sc);}
.rv-subject-name{font-family:var(--font-d);font-weight:600;font-size:16px;color:var(--text);line-height:1.15;}
.rv-subject-meta{font-size:12.5px;color:var(--muted);}
.rv-dark .rv-subject,.rv-light .rv-subject{flex-direction:row;align-items:center;gap:14px;padding:14px 16px 14px 18px;}
.rv-dark .rv-subject-icon,.rv-light .rv-subject-icon{flex:0 0 auto;}
.rv-dark .rv-subject-name,.rv-light .rv-subject-name{flex:1;}
.rv-subject-meta b{color:var(--sc);font-weight:600;}

.rv-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:none;cursor:pointer;font-family:var(--font-b);font-weight:600;font-size:14px;padding:11px 17px;border-radius:12px;transition:transform .12s ease,filter .15s ease,background .15s ease;}
.rv-btn:active{transform:translateY(1px);}
.rv-btn:disabled{opacity:.4;cursor:not-allowed;}
.rv-btn-primary{background:var(--gold);color:var(--gold-ink);}
.rv-btn-primary:hover:not(:disabled){filter:brightness(1.07);}
.rv-btn-ghost{background:var(--surface);color:var(--text);border:1px solid var(--line);}
.rv-btn-ghost:hover{background:var(--surface2);}
.rv-btn-danger{background:var(--again);color:#fff;}
.rv-btn-danger:hover:not(:disabled){filter:brightness(1.07);}
.rv-sm{padding:8px 13px;font-size:13px;}

.rv-icon{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:10px;background:var(--surface);border:1px solid var(--line);color:var(--muted);cursor:pointer;transition:.15s;flex-shrink:0;}
.rv-icon:hover{background:var(--surface2);color:var(--text);}
.rv-icon-primary{background:var(--gold);border-color:var(--gold);color:var(--gold-ink);}
.rv-icon-primary:hover{filter:brightness(1.07);color:var(--gold-ink);}
.rv-icon-danger:hover{background:rgba(240,101,95,.15);color:var(--again);border-color:rgba(240,101,95,.4);}

.rv-decklist{display:flex;flex-direction:column;gap:11px;}
.rv-deck{display:flex;align-items:center;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:15px 15px 15px 18px;transition:border-color .15s;}
.rv-deck:hover{border-color:color-mix(in srgb,var(--sc) 45%,var(--line));}
.rv-deck-info{flex:1;min-width:0;cursor:pointer;}
.rv-deck-name{font-family:var(--font-d);font-weight:600;font-size:16px;margin-bottom:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rv-deck-meta{display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--muted);}
.rv-due-on{color:var(--sc);font-weight:600;}
.rv-due-off{opacity:.6;}
.rv-deck-ctrls{display:flex;gap:6px;flex-shrink:0;}

.rv-empty{text-align:center;padding:52px 20px;color:var(--muted);background:var(--surface);border:1px dashed var(--line);border-radius:18px;}
.rv-empty svg{color:var(--sc);opacity:.85;margin-bottom:14px;}
.rv-empty h3{font-family:var(--font-d);color:var(--text);font-size:19px;margin:0 0 8px;}
.rv-empty p{font-size:14px;max-width:340px;margin:0 auto 20px;line-height:1.5;}
.rv-empty-sm{padding:40px 20px;}.rv-empty-sm p{margin-bottom:0;}

.rv-foot{margin-top:22px;font-size:12px;color:var(--muted);opacity:.7;display:flex;align-items:center;gap:6px;justify-content:center;flex-wrap:wrap;}
.rv-foot svg{vertical-align:-1px;}

.rv-study{display:flex;flex-direction:column;min-height:80vh;}
.rv-study-top{display:flex;align-items:center;gap:14px;margin-bottom:6px;}
.rv-progress{flex:1;height:7px;background:var(--surface2);border-radius:999px;overflow:hidden;}
.rv-progress-bar{height:100%;background:linear-gradient(90deg,var(--sc),color-mix(in srgb,var(--sc) 55%,#fff));border-radius:999px;transition:width .35s ease;}
.rv-remain{font-size:12.5px;color:var(--muted);white-space:nowrap;}
.rv-deck-label{text-align:center;font-family:var(--font-d);font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:14px 0 18px;}

.rv-scene{perspective:1800px;flex:1;display:flex;align-items:center;justify-content:center;min-height:300px;cursor:pointer;}
.rv-card{position:relative;width:100%;max-width:560px;min-height:300px;transform-style:preserve-3d;transition:transform .55s cubic-bezier(.2,.7,.2,1);}
.rv-card.is-flipped{transform:rotateY(180deg);}
.rv-face{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:38px 34px;border-radius:20px;background:var(--paper);color:var(--paper-ink);box-shadow:0 22px 50px -20px rgba(0,0,0,.6),inset 0 0 0 1px var(--paper-line);background-image:repeating-linear-gradient(var(--paper) 0 31px,var(--paper-line) 31px 32px);background-position:0 62px;}
.rv-back{transform:rotateY(180deg);background:var(--paper2);}
.rv-face-tag{position:absolute;top:16px;left:18px;font-family:var(--font-d);font-size:10.5px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:#b1946a;}
.rv-face-text{font-size:23px;line-height:1.4;font-weight:500;max-height:230px;overflow:auto;white-space:pre-wrap;word-break:break-word;}
.rv-back .rv-face-text{font-weight:600;}
.rv-hint{position:absolute;bottom:16px;font-size:11.5px;color:#a9905f;letter-spacing:.03em;}

.rv-reveal{margin:24px auto 0;width:100%;max-width:560px;padding:15px;font-size:15px;background:var(--sc);color:#141018;}
.rv-prompt{background:var(--paper);color:var(--paper-ink);border-radius:20px;padding:34px 30px 30px;position:relative;text-align:center;box-shadow:0 22px 50px -20px rgba(0,0,0,.6),inset 0 0 0 1px var(--paper-line);min-height:150px;display:flex;flex-direction:column;justify-content:center;margin-top:6px;}
.rv-prompt-text{font-size:22px;line-height:1.4;font-weight:500;white-space:pre-wrap;}
.rv-typearea{display:flex;gap:10px;margin-top:18px;}
.rv-typearea .rv-input{flex:1;font-size:16px;text-align:center;}
.rv-answerbox{border-radius:14px;padding:16px 18px;margin-top:18px;border:1px solid var(--line);background:var(--surface);}
.rv-answerbox.ok{border-color:color-mix(in srgb,var(--good) 50%,var(--line));background:color-mix(in srgb,var(--good) 10%,var(--surface));}
.rv-answerbox.no{border-color:color-mix(in srgb,var(--again) 50%,var(--line));background:color-mix(in srgb,var(--again) 10%,var(--surface));}
.rv-answerbox.warn{border-color:color-mix(in srgb,var(--gold) 55%,var(--line));background:color-mix(in srgb,var(--gold) 10%,var(--surface));}
.rv-answerbox.warn .rv-answerbox-status{color:var(--gold);}
.rv-spellhint{display:flex;align-items:center;gap:8px;margin-top:14px;padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--gold) 12%,var(--surface));border:1px solid color-mix(in srgb,var(--gold) 45%,var(--line));color:var(--gold);font-size:13.5px;font-weight:500;}
.rv-showans{margin:12px auto 0;background:none;border:none;color:var(--muted);font-size:13px;text-decoration:underline;cursor:pointer;display:block;}
.rv-answerbox-status{display:flex;align-items:center;gap:7px;font-weight:700;font-family:var(--font-d);font-size:15px;margin-bottom:8px;}
.rv-answerbox.ok .rv-answerbox-status{color:var(--good);}
.rv-answerbox.no .rv-answerbox-status{color:var(--again);}
.rv-answerbox-you{font-size:13px;color:var(--muted);margin-bottom:6px;}
.rv-answerbox-ans{font-size:16px;font-weight:600;}
.rv-options{display:flex;flex-direction:column;gap:10px;margin-top:18px;}
.rv-option{text-align:left;padding:15px 16px;border-radius:13px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-family:var(--font-b);font-size:15px;cursor:pointer;transition:.15s;}
.rv-option:not(:disabled):hover{border-color:var(--sc);background:var(--surface2);}
.rv-option.right{border-color:var(--good);background:color-mix(in srgb,var(--good) 16%,var(--surface));color:var(--good);font-weight:600;}
.rv-option.wrong{border-color:var(--again);background:color-mix(in srgb,var(--again) 16%,var(--surface));color:var(--again);font-weight:600;}
.rv-option.dim{opacity:.5;}
.rv-cardtype{margin-bottom:12px;}
.rv-blankword{font-family:var(--font-d);font-weight:700;font-size:44px;letter-spacing:4px;display:flex;justify-content:center;align-items:flex-end;gap:6px;color:var(--paper-ink);}
.rv-blank{display:inline-flex;align-items:center;justify-content:center;min-width:40px;height:52px;border-bottom:4px solid #c9a86a;color:#b98a3a;}
.rv-blank.ok{color:var(--good);border-color:var(--good);}
.rv-blank.no{color:var(--again);border-color:var(--again);}
.rv-letters{display:grid;grid-template-columns:repeat(auto-fit,minmax(58px,1fr));gap:10px;margin-top:20px;}
.rv-letter{font-family:var(--font-d);font-weight:700;font-size:24px;padding:16px 0;border-radius:14px;border:1px solid var(--line);background:var(--surface);color:var(--text);cursor:pointer;transition:.15s;}
.rv-letter:not(:disabled):hover{border-color:var(--sc);background:var(--surface2);}
.rv-letter.right{border-color:var(--good);background:color-mix(in srgb,var(--good) 18%,var(--surface));color:var(--good);}
.rv-letter.wrong{border-color:var(--again);background:color-mix(in srgb,var(--again) 18%,var(--surface));color:var(--again);}
.rv-letter.sel{border-color:var(--sc);background:color-mix(in srgb,var(--sc) 16%,var(--surface));color:var(--sc);}
.rv-letter.dim{opacity:.45;}
.rv-letterhint{display:block;margin-top:14px;font-size:12.5px;color:#8a7a55;}
.rv-voicebox{margin:2px 0 6px;}
.rv-voicesel{background:var(--surface2);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:7px 10px;font-size:13px;font-family:var(--font-b);max-width:260px;cursor:pointer;}
.rv-voicetest-row{margin-top:10px;}
.rv-voicetest-label{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--muted);margin-bottom:8px;}
.rv-voiceltrs{display:flex;flex-wrap:wrap;gap:6px;}
.rv-voiceltr{width:34px;height:34px;border-radius:9px;border:1px solid var(--line);background:var(--surface2);color:var(--text);font-family:var(--font-d);font-weight:600;font-size:15px;cursor:pointer;transition:.12s;text-transform:lowercase;}
.rv-voiceltr:hover{border-color:var(--gold);color:var(--gold);transform:translateY(-1px);}
.rv-voiceltr:active{transform:translateY(0) scale(.94);background:color-mix(in srgb,var(--gold) 16%,var(--surface2));}
.rv-voiceltr-wide{width:auto;min-width:34px;padding:0 11px;font-size:14px;}
.rv-next{width:100%;justify-content:center;font-size:16px;padding:16px;margin-top:8px;}
.rv-hintbtn{display:inline-flex;align-items:center;gap:6px;margin-top:0;background:none;border:1px dashed var(--line);color:var(--muted);border-radius:10px;padding:8px 12px;font-size:12.5px;cursor:pointer;transition:.15s;}
.rv-hintbtn:hover{border-color:var(--gold);color:var(--gold);}
.rv-hintwrap{display:flex;flex-direction:column;gap:8px;align-items:flex-start;margin-top:14px;}
.rv-qhint{display:flex;align-items:center;gap:8px;margin-top:0;padding:11px 14px;border-radius:12px;background:color-mix(in srgb,var(--gold) 10%,var(--surface));border:1px solid color-mix(in srgb,var(--gold) 40%,var(--line));color:var(--gold);font-size:14px;font-weight:600;letter-spacing:1px;}
.rv-fx{position:fixed;inset:0;pointer-events:none;z-index:70;overflow:hidden;}
.rv-fx-burst{position:absolute;}
.rv-fx-p{position:absolute;left:0;top:0;border-radius:50%;opacity:0;transform:translate(0,0);animation:rvfx 1.15s ease-out forwards;}
@keyframes rvfx{0%{opacity:1;transform:translate(0,0) scale(1);}72%{opacity:1;}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.5);}}
.rv-ipatoggle{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12px;color:var(--muted);cursor:pointer;max-width:420px;line-height:1.4;}
.rv-ipatoggle input{width:15px;height:15px;flex:0 0 auto;cursor:pointer;accent-color:var(--gold);}
.rv-bigletter{font-family:var(--font-d);font-weight:700;font-size:92px;line-height:1;color:var(--paper-ink);text-transform:lowercase;}
.rv-playbtn{width:96px;height:96px;border-radius:50%;border:none;background:var(--sc);color:#141018;display:flex;align-items:center;justify-content:center;cursor:pointer;margin:4px auto 2px;transition:transform .12s,filter .12s;box-shadow:0 6px 18px rgba(0,0,0,.25);}
.rv-playbtn:hover{filter:brightness(1.08);transform:scale(1.04);}
.rv-playbtn:active{transform:scale(.97);}

.rv-grades{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:24px;max-width:560px;width:100%;margin-left:auto;margin-right:auto;}
.rv-grade{display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;border:none;padding:13px 6px;border-radius:13px;font-family:var(--font-b);color:#fff;transition:transform .12s,filter .15s;}
.rv-grade:active{transform:translateY(1px);}
.rv-grade:hover{filter:brightness(1.08);}
.rv-grade b{font-size:14px;font-weight:600;}
.rv-grade small{font-size:11px;opacity:.85;}
.g-again{background:var(--again);}.g-hard{background:var(--hard);color:#3a2c07;}
.g-good{background:var(--good);color:#0f3322;}.g-easy{background:var(--easy);}

.rv-done{text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:70vh;gap:10px;}
.rv-done-check{width:72px;height:72px;border-radius:50%;background:color-mix(in srgb,var(--sc) 18%,transparent);color:var(--sc);display:flex;align-items:center;justify-content:center;margin-bottom:8px;}
.rv-done h2{font-family:var(--font-d);font-size:26px;margin:0;}
.rv-done p{color:var(--muted);margin:0 0 16px;}

.rv-addcard{display:flex;flex-direction:column;gap:10px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px;margin-bottom:22px;}
.rv-input{width:100%;background:var(--bg);border:1px solid var(--line);border-radius:11px;color:var(--text);font-family:var(--font-b);font-size:14.5px;padding:12px 13px;resize:vertical;outline:none;transition:border-color .15s;}
.rv-input:focus{border-color:var(--sc);}
.rv-input::placeholder{color:#6f76a3;}
.rv-code{font-family:ui-monospace,'SF Mono',Menlo,monospace;font-size:12.5px;line-height:1.5;}

.rv-cardlist{display:flex;flex-direction:column;gap:8px;}
.rv-cardrow{display:flex;align-items:center;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:13px;padding:12px 14px;}
.rv-cardrow-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;}
.rv-cardrow-front{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rv-cardrow-back{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.rv-cardrow-side{display:flex;align-items:center;gap:9px;flex-shrink:0;}
.rv-cardrow-next{font-size:11px;color:var(--muted);opacity:.75;white-space:nowrap;}

.rv-backdrop{position:fixed;inset:0;background:rgba(8,9,20,.68);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;z-index:50;animation:rv-fade .18s ease;}
.rv-modal{width:100%;max-width:440px;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:22px;box-shadow:0 30px 60px -20px rgba(0,0,0,.7);animation:rv-pop .2s ease;}
.rv-modal-title{font-family:var(--font-d);font-size:18px;margin:0 0 6px;}
.rv-modal-sub{font-size:13px;color:var(--muted);margin:0 0 14px;line-height:1.5;}
.rv-modal .rv-input{margin-bottom:16px;}
.rv-modal-actions{display:flex;justify-content:flex-end;gap:9px;}

.rv-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:var(--surface2);border:1px solid var(--line);color:var(--text);font-size:13.5px;font-weight:500;padding:11px 18px;border-radius:12px;z-index:60;box-shadow:0 12px 30px -10px rgba(0,0,0,.6);animation:rv-up .2s ease;}

.rv-loading{min-height:60vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:var(--muted);font-size:14px;}
.rv-spinner{width:30px;height:30px;border:3px solid var(--surface2);border-top-color:var(--gold);border-radius:50%;animation:rv-spin .8s linear infinite;}


.rv-head-right{display:flex;align-items:center;gap:10px;}
.rv-streak{display:flex;align-items:center;gap:16px;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:18px 20px;margin-bottom:14px;}
.rv-streak-flame{width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--gold) 20%,transparent);color:var(--gold);flex-shrink:0;}
.rv-streak-num{font-family:var(--font-d);font-weight:700;font-size:34px;line-height:1;}
.rv-streak-label{font-size:13px;color:var(--muted);margin-top:4px;}
.rv-statgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:24px;}
.rv-stat{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;}
.rv-stat-num{font-family:var(--font-d);font-weight:700;font-size:24px;}
.rv-stat-cap{font-size:11.5px;color:var(--muted);margin-top:3px;}
.rv-stat-h{font-family:var(--font-d);font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 10px;}
.rv-heat{display:flex;gap:6px;margin-bottom:26px;}
.rv-heat-cell{flex:1;height:34px;border-radius:6px;background:var(--surface2);border:1px solid var(--line);}
.rv-heat-cell.lvl-1{background:color-mix(in srgb,var(--gold) 32%,var(--surface2));}
.rv-heat-cell.lvl-2{background:color-mix(in srgb,var(--gold) 62%,var(--surface2));}
.rv-heat-cell.lvl-3{background:var(--gold);}
.rv-mbar{display:flex;height:16px;border-radius:999px;overflow:hidden;background:var(--surface2);margin-bottom:12px;}
.rv-mseg{height:100%;}
.seg-mastered{background:var(--good);}
.seg-learning{background:var(--gold);}
.seg-new{background:#5a6091;}
.rv-mlegend{display:flex;gap:16px;flex-wrap:wrap;font-size:12.5px;color:var(--muted);margin-bottom:26px;}
.rv-mlegend .dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;font-style:normal;}
.rv-subjstats{display:flex;flex-direction:column;gap:13px;margin-bottom:8px;}
.rv-subjstat-top{display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;}
.rv-subjstat-name{font-weight:600;font-family:var(--font-d);}
.rv-subjstat-val{color:var(--muted);}
.rv-subjstat-bar{height:8px;border-radius:999px;background:var(--surface2);overflow:hidden;}
.rv-subjstat-bar span{display:block;height:100%;background:var(--sc);border-radius:999px;}
.rv-stat-empty{color:var(--muted);font-size:14px;background:var(--surface);border:1px dashed var(--line);border-radius:14px;padding:20px;text-align:center;}

.rv-strengthsummary{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;}
.rv-spill{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;padding:7px 12px;border-radius:999px;border:1px solid var(--line);}
.rv-spill.up{color:var(--good);background:color-mix(in srgb,var(--good) 12%,transparent);border-color:color-mix(in srgb,var(--good) 40%,var(--line));}
.rv-spill.down{color:var(--again);background:color-mix(in srgb,var(--again) 12%,transparent);border-color:color-mix(in srgb,var(--again) 40%,var(--line));}
.rv-strengthrow{margin-bottom:15px;}
.rv-strengthrow-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;}
.rv-strengthrow-name{font-family:var(--font-d);font-weight:600;font-size:14px;display:flex;align-items:center;gap:8px;}
.rv-strengthrow-val{font-family:var(--font-d);font-weight:700;font-size:14px;}
.rv-tag{font-family:var(--font-b);font-size:10px;font-weight:600;letter-spacing:.04em;padding:2px 7px;border-radius:6px;text-transform:uppercase;}
.tag-strong{background:color-mix(in srgb,var(--good) 20%,transparent);color:var(--good);}
.tag-weak{background:color-mix(in srgb,var(--again) 20%,transparent);color:var(--again);}
.rv-strengthbar{height:9px;border-radius:999px;background:var(--surface2);overflow:hidden;}
.rv-strengthbar span{display:block;height:100%;border-radius:999px;}
.rv-strengthbar .str-hi{background:var(--good);}
.rv-strengthbar .str-mid{background:var(--gold);}
.rv-strengthbar .str-lo{background:var(--again);}
.rv-strengthrow-sub{font-size:11.5px;color:var(--muted);margin-top:5px;}


@keyframes rv-spin{to{transform:rotate(360deg);}}
@keyframes rv-fade{from{opacity:0;}}
@keyframes rv-pop{from{opacity:0;transform:scale(.96);}}
@keyframes rv-up{from{opacity:0;transform:translate(-50%,8px);}}

@media (max-width:480px){
  .rv-title{font-size:28px;} .rv-face-text{font-size:20px;}
  .rv-grade b{font-size:13px;} .rv-grade small{font-size:10px;}
  .rv-subjects{grid-template-columns:repeat(2,1fr);gap:9px;} .rv-subject{padding:13px;}
  .rv-yearsel{flex-direction:column;align-items:stretch;gap:8px;}
}
@media (prefers-reduced-motion:reduce){ .rv-card{transition:none;} *{animation-duration:.01ms !important;} }

/* ---- bubble subjects layout for ALL year groups (placed last to win) ---- */
.rv-root .rv-subjects{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;gap:32px 34px;padding:22px 0 28px;width:min(920px,95vw);margin-left:50%;transform:translateX(-50%);grid-template-columns:none;}
.rv-root .rv-subject{
  flex:0 0 auto;width:var(--bub,140px);aspect-ratio:1/1;padding:calc(var(--bub,140px)*.09);gap:calc(var(--bub,140px)*.02);min-height:0;
  border-radius:50%;flex-direction:column;align-items:center;justify-content:center;text-align:center;overflow:hidden;
  border:1.5px solid rgba(255,255,255,.8);
  background:
    radial-gradient(circle at 50% 122%,color-mix(in srgb,var(--sc) 42%,transparent) 0%,transparent 55%),
    radial-gradient(circle at 50% 46%,rgba(255,255,255,.78) 0%,rgba(255,255,255,.52) 55%,color-mix(in srgb,var(--sc) 30%,rgba(255,255,255,.22)) 88%,color-mix(in srgb,var(--sc) 46%,rgba(255,255,255,.12)) 100%);
  box-shadow:0 7px 16px -6px color-mix(in srgb,var(--sc) 45%,transparent),inset 0 1px 3px rgba(255,255,255,.9),inset 0 -9px 15px -9px color-mix(in srgb,var(--sc) 50%,transparent),inset 0 0 0 2px color-mix(in srgb,var(--sc) 20%,transparent);
  animation:rv-bob 3.6s ease-in-out infinite;
}
.rv-root .rv-subject::before{content:"";position:absolute;top:24%;left:40%;width:7%;height:7%;border-radius:50%;background:rgba(255,255,255,.85);pointer-events:none;display:block;}
.rv-root .rv-subject::after{content:"";position:absolute;top:11%;left:18%;width:33%;height:22%;border-radius:50%;background:radial-gradient(circle at 42% 42%,rgba(255,255,255,.96),rgba(255,255,255,0) 72%);transform:rotate(-25deg);pointer-events:none;}
.rv-root .rv-subject:hover{transform:scale(1.05);animation-play-state:paused;border-color:color-mix(in srgb,var(--sc) 70%,#fff);}
.rv-root .rv-subject:active{transform:scale(.95);}
.rv-root .rv-subject-icon{width:50%;height:50%;border-radius:50%;flex:0 0 auto;background:color-mix(in srgb,var(--sc) 30%,#fff);color:color-mix(in srgb,var(--sc) 78%,#2a2440);box-shadow:0 3px 8px -3px color-mix(in srgb,var(--sc) 60%,transparent);}
.rv-root .rv-subject-icon svg{width:58%;height:58%;}
.rv-root .rv-subject-name{font-size:clamp(13px,2.4vw,20px);line-height:1.05;font-weight:700;color:#2a2440;flex:none;}
.rv-root .rv-subject-meta{display:none;}
.rv-root .rv-subject:nth-child(2n){animation-duration:4s;animation-delay:-1.2s;}
.rv-root .rv-subject:nth-child(3n){animation-duration:3.7s;animation-delay:-.6s;}
.rv-root .rv-subject:nth-child(4n){animation-duration:4.4s;animation-delay:-1.9s;}
.rv-root .rv-subject:nth-child(5n){animation-duration:3.9s;animation-delay:-2.4s;}
@media (prefers-reduced-motion: reduce){.rv-root .rv-subject{animation:none;}}
`;
