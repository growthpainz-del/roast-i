// src/utils/cmudictLexicon.js
var LYRIC_WORDS = {
  // love family
  "love": 1,
  "lover": 2,
  "loving": 2,
  "lovely": 2,
  "loved": 1,
  "loves": 1,
  // heart / soul / fire
  "heart": 1,
  "hearts": 1,
  "heartbeat": 2,
  "heartbreak": 2,
  "heartache": 2,
  "soul": 1,
  "souls": 1,
  "soulful": 2,
  "fire": 2,
  "fires": 2,
  "fired": 2,
  "fiery": 3,
  // feel / real
  "feel": 1,
  "feels": 1,
  "feeling": 2,
  "feelings": 3,
  "felt": 1,
  "real": 1,
  "realize": 3,
  "realized": 3,
  // night / light / right / life
  "night": 1,
  "nights": 1,
  "nightmare": 2,
  "light": 1,
  "lights": 1,
  "lighter": 2,
  "right": 1,
  "rights": 1,
  "life": 1,
  "lives": 1,
  "alive": 2,
  // time / mind / eyes / pain / rain
  "time": 1,
  "times": 1,
  "timing": 2,
  "mind": 1,
  "minds": 1,
  "eyes": 1,
  "eyed": 1,
  "pain": 1,
  "pains": 1,
  "painful": 2,
  "rain": 1,
  "rains": 1,
  "raining": 2,
  "rainy": 2,
  // day / way / say / play / stay
  "day": 1,
  "days": 1,
  "daytime": 2,
  "way": 1,
  "ways": 1,
  "say": 1,
  "says": 1,
  "saying": 2,
  "said": 1,
  "play": 1,
  "plays": 1,
  "playing": 2,
  "player": 2,
  "played": 1,
  "stay": 1,
  "stays": 1,
  "staying": 2,
  "stayed": 1,
  // common 2-syl adverbs/adjectives
  "away": 2,
  "always": 2,
  "maybe": 2,
  "baby": 2,
  "lady": 2,
  "crazy": 2,
  "lazy": 2,
  // -ever compounds
  "forever": 3,
  "together": 3,
  "whatever": 3,
  "whenever": 3,
  "wherever": 3,
  "whoever": 3,
  "never": 2,
  "every": 3,
  "over": 2,
  "under": 2,
  "other": 2,
  "after": 2,
  "before": 2,
  // breath / dream / scream
  "breath": 1,
  "breathe": 1,
  "breathing": 2,
  "dream": 1,
  "dreams": 1,
  "dreaming": 2,
  "dreamer": 2,
  "scream": 1,
  "screams": 1,
  "screaming": 2,
  "stream": 1,
  "streams": 1,
  "streaming": 2,
  // blood / tears / fear / near / dear / clear / here / there / where
  "blood": 1,
  "flood": 1,
  "tears": 1,
  "year": 1,
  "years": 1,
  "hear": 1,
  "hears": 1,
  "hearing": 2,
  "heard": 1,
  "fear": 1,
  "fears": 1,
  "fearing": 2,
  "feared": 1,
  "near": 1,
  "nearly": 2,
  "dear": 1,
  "dearly": 2,
  "clear": 1,
  "clearly": 2,
  "here": 1,
  "there": 1,
  "where": 1,
  // share / care / dare / bare
  "share": 1,
  "shares": 1,
  "sharing": 2,
  "shared": 1,
  "care": 1,
  "cares": 1,
  "caring": 2,
  "cared": 1,
  "dare": 1,
  "dares": 1,
  "bare": 1,
  "barely": 2,
  // want / need / know / show / grow / flow / glow / blow / throw
  "want": 1,
  "wants": 1,
  "wanting": 2,
  "wanted": 2,
  "need": 1,
  "needs": 1,
  "needing": 2,
  "needed": 2,
  "know": 1,
  "knows": 1,
  "knowing": 2,
  "known": 1,
  "show": 1,
  "shows": 1,
  "showing": 2,
  "shown": 1,
  "grow": 1,
  "grows": 1,
  "growing": 2,
  "grown": 1,
  "flow": 1,
  "flows": 1,
  "flowing": 2,
  "glow": 1,
  "glows": 1,
  "glowing": 2,
  "blow": 1,
  "blows": 1,
  "blowing": 2,
  "blown": 1,
  "throw": 1,
  "throws": 1,
  "throwing": 2,
  "thrown": 1,
  // go / come / run / done / one
  "go": 1,
  "goes": 1,
  "going": 2,
  "gone": 1,
  "come": 1,
  "comes": 1,
  "coming": 2,
  "came": 1,
  "run": 1,
  "runs": 1,
  "running": 2,
  "ran": 1,
  "done": 1,
  "one": 1,
  "once": 1,
  "some": 1,
  "someone": 2,
  "something": 2,
  "sometimes": 2,
  "somewhere": 2,
  "somehow": 2,
  // home / alone / hope
  "home": 1,
  "homes": 1,
  "alone": 2,
  "stone": 1,
  "bone": 1,
  "tone": 1,
  "zone": 1,
  "phone": 1,
  "throne": 1,
  "hope": 1,
  "hopes": 1,
  "hoping": 2,
  "hoped": 1,
  // smoke / broke / woke / spoke
  "smoke": 1,
  "broke": 1,
  "woke": 1,
  "spoke": 1,
  // hold / told / bold / cold / fold / gold / old / sold
  "hold": 1,
  "holds": 1,
  "holding": 2,
  "held": 1,
  "told": 1,
  "bold": 1,
  "cold": 1,
  "fold": 1,
  "gold": 1,
  "old": 1,
  "sold": 1,
  // world / word / girl / boy
  "world": 1,
  "words": 1,
  "word": 1,
  "girl": 1,
  "girls": 1,
  "boy": 1,
  "boys": 1,
  // voice / choice / noise / joy
  "voice": 1,
  "voices": 2,
  "choice": 1,
  "choices": 2,
  "noise": 1,
  "joy": 1,
  "joyful": 2,
  // face / place / grace / race / space / trace
  "face": 1,
  "faces": 2,
  "place": 1,
  "places": 2,
  "grace": 1,
  "race": 1,
  "space": 1,
  "trace": 1,
  // take / make / wake / break / shake
  "take": 1,
  "takes": 1,
  "taking": 2,
  "taken": 2,
  "make": 1,
  "makes": 1,
  "making": 2,
  "made": 1,
  "wake": 1,
  "wakes": 1,
  "waking": 2,
  "woken": 2,
  "break": 1,
  "breaks": 1,
  "breaking": 2,
  "broken": 2,
  "shake": 1,
  "shakes": 1,
  "shaking": 2,
  "shook": 1,
  "shaken": 2,
  // give / live / die / try / cry / fly
  "give": 1,
  "gives": 1,
  "giving": 2,
  "gave": 1,
  "given": 2,
  "live": 1,
  "lived": 1,
  "die": 1,
  "dies": 1,
  "dying": 2,
  "died": 1,
  "try": 1,
  "tries": 1,
  "trying": 2,
  "tried": 1,
  "cry": 1,
  "cries": 1,
  "crying": 2,
  "cried": 1,
  "fly": 1,
  "flies": 1,
  "flying": 2,
  "flew": 1,
  "flown": 1,
  // high / low / slow / close
  "high": 1,
  "higher": 2,
  "highest": 2,
  "low": 1,
  "lower": 2,
  "lowest": 2,
  "slow": 1,
  "slowly": 2,
  "slower": 2,
  "close": 1,
  "closer": 2,
  "closest": 2,
  // adjective powerwords
  "beautiful": 3,
  "powerful": 3,
  "wonderful": 3,
  "remember": 3,
  "forget": 2,
  "believe": 2,
  "trust": 1,
  "strong": 1,
  "stronger": 2,
  "strength": 1,
  "long": 1,
  "longer": 2,
  "longest": 2,
  "along": 2,
  "wrong": 1,
  "belong": 2,
  "song": 1,
  "songs": 1,
  // sing / bring / ring / thing / king / wing / spring
  "sing": 1,
  "sings": 1,
  "singing": 2,
  "singer": 2,
  "sang": 1,
  "sung": 1,
  "bring": 1,
  "brings": 1,
  "bringing": 2,
  "brought": 1,
  "ring": 1,
  "rings": 1,
  "ringing": 2,
  "thing": 1,
  "things": 1,
  "anything": 3,
  "everything": 3,
  "nothing": 2,
  "king": 1,
  "kingdom": 2,
  "kings": 1,
  "wing": 1,
  "wings": 1,
  "spring": 1,
  "strings": 1,
  "string": 1,
  // think / drink / stand / hand / land / band / grand
  "think": 1,
  "thinks": 1,
  "thinking": 2,
  "thought": 1,
  "drink": 1,
  "drinks": 1,
  "drinking": 2,
  "drank": 1,
  "drunk": 1,
  "stand": 1,
  "stands": 1,
  "standing": 2,
  "stood": 1,
  "understand": 3,
  "hand": 1,
  "hands": 1,
  "handle": 2,
  "land": 1,
  "lands": 1,
  "island": 2,
  "band": 1,
  "bands": 1,
  "grand": 1,
  "brand": 1,
  "demand": 2,
  "command": 2,
  // sound / ground / round / down / town / now / how / out
  "found": 1,
  "sounds": 1,
  "sound": 1,
  "ground": 1,
  "round": 1,
  "around": 2,
  "bound": 1,
  "wound": 1,
  "pound": 1,
  "down": 1,
  "town": 1,
  "brown": 1,
  "crown": 1,
  "frown": 1,
  "gown": 1,
  "now": 1,
  "how": 1,
  "wow": 1,
  "allow": 2,
  "out": 1,
  "about": 2,
  "shout": 1,
  "doubt": 1,
  "without": 2,
  "throughout": 2,
  "hour": 2,
  "hours": 2,
  "tower": 2,
  "flower": 2,
  "shower": 2,
  // mouth / truth / youth / smooth
  "mouth": 1,
  "south": 1,
  "truth": 1,
  "youth": 1,
  "smooth": 1,
  // move / prove / groove / lose / choose / use / chase / waste
  "move": 1,
  "moves": 1,
  "moving": 2,
  "moved": 1,
  "movement": 2,
  "prove": 1,
  "proves": 1,
  "groove": 1,
  "grooves": 1,
  "lose": 1,
  "loses": 2,
  "losing": 2,
  "lost": 1,
  "choose": 1,
  "choosing": 2,
  "chose": 1,
  "chosen": 2,
  "use": 1,
  "using": 2,
  "used": 1,
  "chase": 1,
  "chases": 2,
  "chasing": 2,
  "waste": 1,
  "taste": 1,
  "paste": 1,
  "haste": 1,
  // smile / while / miles / wild / child
  "smile": 1,
  "smiles": 2,
  "smiling": 2,
  "smiled": 1,
  "while": 1,
  "miles": 1,
  "mile": 1,
  "file": 1,
  "style": 1,
  "wild": 1,
  "child": 1,
  "children": 2,
  // side / ride / wide / guide / hide / slide / pride / bride / shine / mine
  "side": 1,
  "sides": 1,
  "inside": 2,
  "outside": 2,
  "beside": 2,
  "ride": 1,
  "rides": 1,
  "riding": 2,
  "rode": 1,
  "ridden": 2,
  "wide": 1,
  "guide": 1,
  "hide": 1,
  "slide": 1,
  "pride": 1,
  "bride": 1,
  "shine": 1,
  "shines": 2,
  "shining": 2,
  "shined": 1,
  "shone": 1,
  "mine": 1,
  "line": 1,
  "lines": 1,
  "vine": 1,
  "wine": 1,
  "fine": 1,
  "dine": 1,
  "sign": 1,
  "define": 2,
  "divine": 2,
  "outline": 2,
  "sunshine": 2,
  "decline": 2,
  // arrive / drive / thrive / survive
  "arrive": 2,
  "drive": 1,
  "thrive": 1,
  "survive": 2,
  "strive": 1,
  // -ive adjectives
  "positive": 3,
  "negative": 3,
  "massive": 2,
  "passive": 2,
  // wave / brave / save
  "wave": 1,
  "waves": 1,
  "waving": 2,
  "brave": 1,
  "save": 1,
  "cave": 1,
  "pave": 1,
  "safe": 1,
  "safely": 2,
  // fate / gate / hate / mate / rate / state / wait / weight / great
  "late": 1,
  "fate": 1,
  "gate": 1,
  "hate": 1,
  "mate": 1,
  "rate": 1,
  "state": 1,
  "wait": 1,
  "weight": 1,
  "great": 1,
  "create": 2,
  "celebrate": 3,
  "appreciate": 4,
  // street / beat / heat / sweet / free / tree / see / key
  "street": 1,
  "streets": 1,
  "beat": 1,
  "beats": 1,
  "heat": 1,
  "seat": 1,
  "treat": 1,
  "feat": 1,
  "sweet": 1,
  "greet": 1,
  "meet": 1,
  "feet": 1,
  "keep": 1,
  "deep": 1,
  "sleep": 1,
  "weep": 1,
  "free": 1,
  "tree": 1,
  "three": 1,
  "see": 1,
  "be": 1,
  "me": 1,
  "we": 1,
  "he": 1,
  "she": 1,
  "the": 1,
  "key": 1,
  "keys": 1,
  // sky / why / my / by / dry
  "sky": 1,
  "why": 1,
  "my": 1,
  "by": 1,
  "dry": 1,
  // consonant+ck words (1 syl)
  "black": 1,
  "back": 1,
  "track": 1,
  "crack": 1,
  "lack": 1,
  "pack": 1,
  "rack": 1,
  "stack": 1,
  "attack": 2,
  // -ight words (1 syl)
  "white": 1,
  "write": 1,
  "fight": 1,
  "might": 1,
  "sight": 1,
  "tight": 1,
  "bright": 1,
  "flight": 1,
  // short vowel words
  "hit": 1,
  "sit": 1,
  "bit": 1,
  "fit": 1,
  "wit": 1,
  "split": 1,
  "spit": 1,
  "grit": 1,
  "hot": 1,
  "got": 1,
  "lot": 1,
  "shot": 1,
  "spot": 1,
  "top": 1,
  "hop": 1,
  "drop": 1,
  "stop": 1,
  "pop": 1,
  "cut": 1,
  "but": 1,
  "put": 1,
  "gut": 1,
  "nut": 1,
  "shut": 1,
  "strut": 1,
  "stuff": 1,
  "enough": 2,
  "tough": 1,
  "rough": 1,
  "dead": 1,
  "head": 1,
  "read": 1,
  "lead": 1,
  "bed": 1,
  "red": 1,
  "fed": 1,
  "bled": 1,
  "fled": 1,
  // -eak/-eek words (1 syl)
  "speak": 1,
  "weak": 1,
  "freak": 1,
  "sneak": 1,
  "peak": 1,
  "leak": 1,
  "steak": 1,
  // walk/talk/call/fall (1 syl)
  "walk": 1,
  "talk": 1,
  "call": 1,
  "fall": 1,
  "wall": 1,
  "ball": 1,
  "hall": 1,
  "tall": 1,
  "small": 1,
  "all": 1,
  "mall": 1,
  // cool/fool/pool/tool/rule/school (1 syl)
  "cool": 1,
  "fool": 1,
  "pool": 1,
  "tool": 1,
  "rule": 1,
  "school": 1,
  "pull": 1,
  "full": 1,
  "bull": 1,
  // -urn/-urn
  "turn": 1,
  "burn": 1,
  "learn": 1,
  "earn": 1,
  "return": 2,
  "concern": 2,
  "hurt": 1,
  "burst": 1,
  "first": 1,
  "worst": 1,
  "thirst": 1,
  "curse": 1,
  // -each/-each
  "church": 1,
  "search": 1,
  "reach": 1,
  "teach": 1,
  "each": 1,
  "beach": 1,
  "speech": 1,
  "peace": 1,
  // -ance words
  "chance": 1,
  "dance": 1,
  "glance": 1,
  "trance": 1,
  "romance": 2,
  "advance": 2,
  "balance": 2,
  // -ange words
  "change": 1,
  "strange": 1,
  "range": 1,
  "arrange": 2,
  "exchange": 2,
  // -ough (silent) words
  "through": 1,
  "though": 1,
  "although": 2,
  "thought": 1,
  "bought": 1,
  "caught": 1,
  "taught": 1,
  "brought": 1,
  "fought": 1,
  "sought": 1,
  "ought": 1,
  // could/would/should/good
  "could": 1,
  "would": 1,
  "should": 1,
  "good": 1,
  "wood": 1,
  "stood": 1,
  "hood": 1,
  // look/book/cook/took/hook
  "look": 1,
  "book": 1,
  "cook": 1,
  "took": 1,
  "hook": 1,
  // moon/soon/spoon/room/boom
  "moon": 1,
  "soon": 1,
  "spoon": 1,
  "room": 1,
  "boom": 1,
  "zoom": 1,
  "bloom": 1,
  "doom": 1,
  // blue/true/glue/clue/crew/knew/flew/grew/drew/new/few/dew
  "blue": 1,
  "true": 1,
  "glue": 1,
  "clue": 1,
  "crew": 1,
  "knew": 1,
  "flew": 1,
  "grew": 1,
  "drew": 1,
  "new": 1,
  "few": 1,
  "dew": 1,
  "view": 2,
  // -oken/-ozen/-osen/-olen words (2 syl)
  "token": 2,
  "spoken": 2,
  "stolen": 2,
  "frozen": 2,
  "chosen": 2,
  // common 2-syl past/participial
  "happen": 2,
  "fallen": 2,
  "hidden": 2,
  "risen": 2,
  // roaster-domain words
  "phonetic": 3,
  "syllable": 3,
  "cadence": 2,
  "rhythm": 2,
  "lyric": 2,
  "lyrics": 2,
  "melody": 3,
  "harmony": 3,
  "chorus": 2,
  "verse": 1,
  "bridge": 1,
  "producer": 3,
  "engineer": 3,
  "creative": 3,
  "emotion": 3,
  "emotional": 4,
  "energy": 3,
  "energetic": 4,
  "aggressive": 3,
  "progressive": 3,
  "expressive": 3,
  "impressive": 3,
  "excessive": 3,
  "intensity": 4,
  "clarity": 4,
  "sincerity": 4,
  "authentic": 3,
  "automatic": 4,
  "dramatic": 3,
  "charismatic": 4,
  "systematic": 4,
  "colorful": 3,
  "meaningful": 3,
  "grateful": 2,
  "fateful": 2,
  "hateful": 2,
  "wasteful": 2,
  "formula": 3,
  "cinema": 3,
  "frequency": 3,
  "tendency": 3,
  "urgency": 2
};
var WEB_WORDS = { "about": 2, "our": 2, "other": 2, "information": 4, "any": 2, "only": 2, "contact": 2, "business": 2, "also": 2, "pm": 2, "online": 2, "services": 3, "service": 2, "people": 2, "over": 2, "into": 2, "email": 2, "products": 2, "music": 2, "data": 2, "product": 2, "system": 2, "city": 2, "policy": 3, "number": 2, "available": 4, "copyright": 3, "support": 2, "message": 2, "after": 2, "software": 2, "video": 3, "info": 2, "public": 2, "review": 2, "order": 2, "very": 2, "privacy": 3, "items": 2, "company": 3, "many": 2, "user": 2, "under": 2, "general": 3, "research": 2, "university": 5, "january": 4, "reviews": 2, "program": 2, "management": 3, "united": 3, "hotel": 2, "item": 2, "international": 5, "center": 2, "ebay": 2, "travel": 2, "comments": 2, "development": 4, "report": 2, "member": 2, "details": 2, "before": 2, "hotels": 2, "because": 2, "local": 2, "using": 2, "results": 2, "office": 2, "education": 4, "national": 3, "design": 2, "posted": 2, "internet": 3, "address": 2, "community": 4, "within": 2, "area": 3, "dvd": 3, "shipping": 2, "reserved": 2, "subject": 2, "between": 2, "forum": 2, "family": 3, "even": 2, "special": 2, "prices": 2, "website": 2, "index": 2, "being": 2, "women": 2, "open": 2, "today": 2, "technology": 4, "project": 2, "pages": 2, "version": 2, "section": 2, "related": 3, "security": 4, "county": 2, "american": 4, "photo": 2, "members": 2, "power": 2, "network": 2, "computer": 3, "systems": 2, "total": 2, "following": 3, "download": 2, "without": 2, "access": 2, "resources": 3, "current": 2, "media": 3, "control": 2, "water": 2, "history": 3, "pictures": 2, "personal": 3, "including": 3, "directory": 4, "location": 3, "rating": 2, "government": 3, "children": 2, "during": 2, "usa": 3, "return": 2, "students": 2, "shopping": 2, "account": 2, "level": 2, "digital": 3, "profile": 2, "previous": 3, "events": 2, "hours": 2, "image": 2, "department": 3, "title": 2, "description": 3, "insurance": 3, "another": 3, "property": 3, "cd": 2, "money": 2, "quality": 3, "every": 3, "listing": 2, "content": 2, "country": 2, "private": 2, "little": 2, "visit": 2, "reply": 2, "customer": 3, "december": 3, "compare": 2, "movies": 2, "include": 2, "college": 2, "value": 2, "article": 3, "provide": 2, "author": 2, "different": 3, "around": 2, "canada": 3, "process": 2, "training": 2, "credit": 2, "science": 2, "categories": 4, "advanced": 2, "english": 2, "estate": 2, "conditions": 3, "select": 2, "windows": 2, "photos": 2, "category": 4, "gallery": 3, "table": 2, "register": 3, "however": 3, "october": 3, "november": 3, "market": 2, "library": 3, "really": 2, "action": 2, "series": 2, "model": 2, "features": 2, "industry": 3, "human": 2, "provided": 3, "tv": 2, "required": 3, "second": 2, "accessories": 4, "movie": 2, "forums": 2, "september": 3, "better": 2, "questions": 2, "july": 2, "yahoo": 2, "going": 2, "medical": 3, "server": 2, "pc": 2, "study": 2, "application": 4, "articles": 3, "feedback": 2, "again": 2, "looking": 2, "issues": 2, "april": 2, "never": 2, "users": 2, "complete": 2, "topic": 2, "comment": 2, "financial": 3, "working": 2, "against": 2, "standard": 2, "person": 2, "below": 2, "mobile": 2, "party": 2, "payment": 2, "equipment": 3, "login": 2, "student": 2, "programs": 2, "offers": 2, "legal": 2, "above": 2, "recent": 2, "problem": 2, "memory": 3, "performance": 3, "social": 2, "august": 2, "language": 2, "story": 2, "options": 2, "experience": 4, "create": 2, "body": 2, "america": 4, "important": 3, "paper": 2, "single": 2, "activities": 4, "example": 3, "additional": 4, "password": 2, "latest": 2, "something": 2, "question": 2, "changes": 2, "texas": 2, "poker": 2, "status": 2, "issue": 2, "building": 2, "seller": 2, "february": 4, "always": 2, "result": 2, "audio": 3, "offer": 2, "easy": 2, "given": 2, "event": 2, "release": 2, "analysis": 4, "request": 2, "china": 2, "making": 2, "picture": 2, "possible": 3, "professional": 4, "major": 2, "areas": 3, "future": 2, "committee": 3, "problems": 2, "london": 2, "washington": 3, "meeting": 2, "become": 2, "interest": 2, "enter": 2, "california": 4, "similar": 3, "garden": 2, "million": 2, "added": 2, "reference": 3, "companies": 3, "listed": 2, "baby": 2, "learning": 2, "energy": 3, "delivery": 4, "popular": 3, "stories": 2, "computers": 3, "journal": 2, "reports": 2, "welcome": 2, "central": 2, "images": 3, "president": 3, "notice": 2, "original": 4, "radio": 3, "until": 2, "color": 2, "council": 2, "away": 2, "includes": 2, "australia": 3, "discussion": 3, "archive": 2, "others": 2, "entertainment": 4, "agreement": 3, "format": 2, "society": 4, "safety": 2, "edition": 3, "messages": 3, "marketing": 3, "further": 2, "updated": 3, "association": 5, "able": 2, "having": 2, "provides": 2, "david": 2, "already": 3, "studies": 2, "common": 2, "specific": 3, "several": 2, "living": 2, "collection": 3, "display": 2, "limited": 3, "powered": 2, "solutions": 3, "director": 3, "daily": 2, "natural": 3, "whether": 2, "electronics": 4, "upon": 2, "period": 3, "planning": 2, "database": 3, "official": 3, "weather": 2, "average": 3, "technical": 3, "window": 2, "region": 2, "island": 2, "record": 2, "direct": 2, "microsoft": 3, "conference": 3, "environment": 4, "records": 2, "district": 2, "calendar": 3, "url": 3, "statement": 2, "update": 2, "ever": 2, "downloads": 2, "early": 2, "resource": 2, "present": 2, "applications": 4, "either": 2, "ago": 2, "document": 3, "material": 4, "written": 2, "federal": 3, "hosting": 2, "final": 2, "adult": 2, "tickets": 2, "centre": 2, "requirements": 3, "via": 2, "finance": 2, "minutes": 2, "europe": 2, "reading": 2, "topics": 2, "individual": 5, "auto": 2, "cover": 2, "usually": 4, "edit": 2, "together": 3, "videos": 3, "percent": 2, "function": 2, "unit": 2, "getting": 2, "global": 2, "economic": 4, "player": 2, "projects": 2, "lyrics": 2, "often": 2, "subscribe": 2, "submit": 2, "germany": 3, "amount": 2, "included": 3, "everything": 3, "various": 3, "linux": 2, "production": 3, "commercial": 3, "advertising": 4, "received": 2, "treatment": 2, "newsletter": 3, "archives": 2, "knowledge": 2, "magazine": 3, "error": 2, "camera": 3, "currently": 3, "construction": 3, "registered": 3, "receive": 2, "domain": 2, "methods": 2, "chapter": 2, "protection": 3, "policies": 3, "beauty": 2, "manager": 3, "india": 3, "position": 3, "taken": 2, "listings": 2, "models": 2, "michael": 2, "cases": 2, "engineering": 4, "florida": 3, "simple": 2, "wireless": 2, "license": 2, "friday": 2, "annual": 3, "published": 2, "later": 2, "basic": 2, "sony": 2, "corporate": 3, "google": 2, "method": 2, "purchase": 2, "customers": 3, "active": 2, "response": 2, "practice": 2, "hardware": 2, "figure": 2, "materials": 4, "fire": 2, "holiday": 3, "enough": 2, "designed": 2, "along": 2, "among": 2, "writing": 2, "html": 4, "countries": 2, "discount": 2, "higher": 2, "effects": 2, "created": 3, "remember": 3, "standards": 2, "yellow": 2, "political": 4, "increase": 2, "advertise": 3, "kingdom": 2, "environmental": 5, "storage": 2, "japan": 2, "doing": 2, "entry": 2, "nature": 2, "orders": 2, "availability": 6, "africa": 3, "summary": 3, "agency": 3, "monday": 2, "european": 4, "activity": 4, "copy": 2, "although": 2, "western": 2, "income": 2, "employment": 3, "overall": 3, "river": 2, "commission": 3, "package": 2, "contents": 2, "players": 2, "engine": 2, "album": 2, "regional": 3, "supplies": 2, "started": 2, "administration": 5, "institute": 3, "double": 2, "exchange": 2, "sponsored": 2, "electronic": 4, "continue": 3, "across": 2, "benefits": 3, "needed": 2, "season": 2, "apply": 2, "someone": 2, "anything": 3, "printer": 2, "condition": 3, "effective": 3, "believe": 2, "organization": 5, "effect": 2, "sunday": 2, "selection": 3, "casino": 3, "pdf": 3, "menu": 2, "volume": 2, "anyone": 3, "mortgage": 2, "silver": 2, "corporation": 4, "inside": 2, "solution": 3, "mature": 2, "rather": 2, "addition": 3, "supply": 2, "nothing": 2, "certain": 2, "executive": 4, "running": 2, "lower": 2, "necessary": 4, "union": 2, "jewelry": 3, "according": 3, "dc": 2, "clothing": 2, "particular": 4, "robert": 2, "homepage": 2, "hour": 2, "islands": 2, "advice": 2, "career": 2, "military": 4, "rental": 2, "decision": 3, "british": 2, "woman": 2, "facilities": 4, "sellers": 2, "middle": 2, "cable": 2, "opportunities": 5, "taking": 2, "values": 2, "division": 3, "coming": 2, "tuesday": 2, "object": 2, "lesbian": 3, "appropriate": 4, "machine": 2, "logo": 2, "actually": 4, "statistics": 3, "client": 2, "ok": 2, "returns": 2, "capital": 3, "follow": 2, "sample": 2, "investment": 3, "saturday": 3, "christmas": 2, "england": 2, "culture": 2, "starting": 2, "registration": 4, "thursday": 2, "courses": 2, "consumer": 3, "airport": 2, "foreign": 2, "artist": 2, "outside": 2, "furniture": 3, "levels": 2, "channel": 2, "letter": 2, "ideas": 3, "wednesday": 2, "structure": 2, "summer": 2, "allow": 2, "degree": 2, "contract": 2, "button": 2, "releases": 3, "super": 2, "matter": 2, "custom": 2, "virginia": 3, "almost": 2, "located": 3, "multiple": 3, "asian": 2, "distribution": 4, "editor": 3, "industrial": 4, "potential": 3, "cnet": 2, "ltd": 3, "hp": 2, "focus": 2, "featured": 2, "idea": 3, "female": 2, "responsible": 4, "communications": 5, "associated": 4, "thomas": 2, "primary": 3, "cancer": 2, "numbers": 2, "reason": 2, "browser": 2, "foundation": 3, "answer": 2, "friendly": 2, "schedule": 2, "documents": 3, "communication": 5, "purpose": 2, "feature": 2, "police": 2, "everyone": 3, "independent": 4, "ip": 2, "approach": 2, "cameras": 3, "physical": 3, "operating": 4, "medicine": 3, "ratings": 2, "chicago": 3, "happy": 2, "wanted": 2, "developed": 3, "unique": 2, "survey": 2, "prior": 2, "telephone": 3, "ready": 2, "animal": 3, "sources": 2, "mexico": 3, "population": 4, "regular": 3, "secure": 2, "navigation": 4, "operations": 4, "therefore": 2, "simply": 2, "evidence": 3, "station": 2, "christian": 2, "paypal": 2, "favorite": 3, "understand": 3, "option": 2, "master": 2, "valley": 2, "recently": 3, "probably": 3, "rentals": 2, "publications": 4, "worldwide": 2, "improve": 2, "connection": 3, "publisher": 3, "larger": 2, "anti": 2, "networks": 2, "parents": 2, "nokia": 3, "impact": 2, "transfer": 2, "introduction": 4, "kitchen": 2, "carolina": 4, "wedding": 2, "properties": 3, "hospital": 3, "overview": 3, "accommodation": 5, "owners": 2, "disease": 2, "excellent": 3, "italy": 3, "perfect": 2, "opportunity": 5, "classic": 2, "basis": 2, "command": 2, "cities": 2, "william": 2, "express": 2, "award": 2, "distance": 2, "peter": 2, "assessment": 3, "ensure": 2, "involved": 2, "extra": 2, "especially": 3, "interface": 3, "partners": 2, "budget": 2, "rated": 2, "success": 2, "maximum": 3, "operation": 4, "existing": 3, "selected": 3, "amazon": 3, "patients": 2, "restaurants": 3, "beautiful": 3, "warning": 2, "locations": 3, "forward": 2, "flowers": 2, "significant": 4, "technologies": 4, "owner": 2, "retail": 2, "animals": 3, "useful": 2, "directly": 3, "manufacturer": 5, "providing": 3, "housing": 2, "catalog": 3, "searches": 2, "trying": 2, "mother": 2, "authority": 4, "considered": 3, "xml": 3, "traffic": 2, "programme": 2, "input": 2, "strategy": 3, "agent": 2, "valid": 2, "modern": 2, "senior": 2, "ireland": 3, "teaching": 2, "testing": 2, "trial": 2, "units": 2, "instead": 2, "canadian": 4, "normal": 2, "enterprise": 3, "entire": 3, "educational": 5, "md": 2, "leading": 2, "metal": 2, "positive": 3, "fitness": 2, "chinese": 2, "opinion": 3, "asia": 2, "football": 2, "abstract": 2, "uses": 2, "output": 2, "mr": 2, "greater": 2, "likely": 2, "develop": 2, "employees": 3, "artists": 2, "alternative": 4, "processing": 3, "responsibility": 6, "resolution": 4, "java": 2, "publication": 4, "relations": 3, "contains": 2, "session": 2, "multi": 2, "photography": 4, "republic": 3, "components": 3, "vacation": 3, "century": 3, "academic": 4, "assistance": 3, "completed": 3, "graphics": 2, "indian": 3, "mary": 2, "expected": 3, "dating": 2, "pacific": 3, "mountain": 2, "organizations": 5, "filter": 2, "mailing": 2, "vehicle": 3, "longer": 2, "consider": 3, "northern": 2, "behind": 2, "panel": 2, "german": 2, "buying": 2, "proposed": 2, "default": 2, "require": 2, "iraq": 2, "outdoor": 2, "morning": 2, "otherwise": 3, "allows": 2, "protein": 2, "reported": 3, "transportation": 4, "mini": 2, "politics": 3, "partner": 2, "disclaimer": 3, "authors": 2, "faculty": 3, "parties": 2, "membership": 3, "mission": 2, "modified": 3, "released": 2, "internal": 3, "recommended": 4, "unless": 2, "richard": 2, "detailed": 2, "japanese": 3, "approved": 2, "background": 2, "target": 2, "except": 2, "character": 3, "usb": 3, "maintenance": 3, "ability": 4, "maybe": 2, "functions": 2, "moving": 2, "places": 2, "php": 3, "pretty": 2, "trademarks": 2, "southern": 2, "yourself": 2, "etc": 4, "winter": 2, "battery": 3, "pressure": 2, "submitted": 3, "boston": 2, "keywords": 2, "medium": 3, "television": 4, "interested": 3, "purposes": 3, "throughout": 2, "itself": 2, "defined": 2, "papers": 2, "playing": 2, "awards": 2, "studio": 3, "reader": 2, "virtual": 3, "device": 2, "established": 3, "answers": 2, "remote": 2, "programming": 3, "external": 3, "apple": 2, "regarding": 3, "instructions": 3, "offered": 2, "theory": 2, "enjoy": 2, "remove": 2, "surface": 2, "minimum": 3, "visual": 3, "variety": 4, "teachers": 2, "isbn": 4, "martin": 2, "manual": 3, "subjects": 2, "agents": 2, "increased": 2, "repair": 2, "civil": 2, "understanding": 4, "beginning": 3, "associates": 4, "finally": 3, "updates": 2, "desktop": 2, "classes": 2, "paris": 2, "ohio": 3, "sector": 2, "capacity": 4, "requires": 2, "jersey": 2, "fully": 2, "father": 2, "electric": 3, "instruments": 3, "officer": 3, "driver": 2, "businesses": 3, "respect": 2, "unknown": 2, "specified": 3, "restaurant": 3, "procedures": 3, "teacher": 2, "relationship": 4, "workers": 2, "georgia": 2, "traditional": 4, "campus": 2, "showing": 2, "creative": 3, "benefit": 3, "progress": 2, "funding": 2, "devices": 3, "agree": 2, "fiction": 2, "sometimes": 2, "watches": 2, "careers": 2, "beyond": 2, "families": 3, "museum": 3, "themselves": 2, "transport": 2, "interesting": 3, "evaluation": 5, "accepted": 3, "former": 2, "implementation": 5, "complex": 2, "galleries": 3, "references": 4, "presented": 3, "agencies": 3, "literature": 4, "respective": 3, "parent": 2, "spanish": 2, "michigan": 3, "columbia": 4, "setting": 2, "economy": 4, "highest": 2, "helpful": 2, "monthly": 2, "critical": 3, "musical": 3, "definition": 4, "secretary": 4, "angeles": 3, "networking": 3, "australian": 3, "employee": 3, "bottom": 2, "magazines": 3, "packages": 3, "detail": 2, "francisco": 3, "begin": 2, "individuals": 5, "colorado": 4, "royal": 2, "russian": 2, "largest": 2, "african": 3, "titles": 2, "relevant": 3, "guidelines": 2, "justice": 2, "connect": 2, "bible": 2, "basket": 2, "applied": 2, "weekly": 2, "installation": 4, "described": 2, "demand": 2, "vegas": 2, "attention": 3, "advance": 2, "diet": 2, "army": 2, "auction": 2, "difference": 3, "allowed": 2, "correct": 2, "nation": 2, "selling": 2, "seven": 2, "older": 2, "illinois": 3, "regulations": 4, "elements": 3, "species": 2, "module": 2, "resort": 2, "facility": 4, "random": 2, "pricing": 2, "dvds": 3, "certificate": 4, "minister": 3, "motion": 2, "fashion": 2, "directions": 3, "visitors": 3, "documentation": 5, "monitor": 3, "trading": 2, "forest": 2, "coverage": 3, "couple": 2, "giving": 2, "vision": 2, "ending": 2, "clients": 2, "actions": 2, "listen": 2, "discuss": 2, "accept": 2, "automotive": 4, "naked": 2, "successful": 3, "communities": 4, "clinical": 3, "situation": 4, "sciences": 2, "markets": 2, "lowest": 2, "highly": 2, "publishing": 3, "appear": 2, "emergency": 4, "developing": 4, "currency": 3, "leather": 2, "determine": 3, "temperature": 4, "announcements": 3, "patient": 2, "actual": 3, "historical": 4, "commerce": 2, "perhaps": 2, "persons": 2, "difficult": 3, "scientific": 4, "satellite": 3, "village": 2, "accounts": 2, "amateur": 3, "xbox": 2, "particularly": 5, "factors": 2, "coffee": 2, "settings": 2, "buyer": 2, "cultural": 3, "easily": 3, "oral": 2, "poster": 2, "functional": 3, "holidays": 3, "zealand": 2, "balance": 2, "monitoring": 4, "graduate": 3, "replies": 2, "architecture": 4, "initial": 3, "label": 2, "thinking": 2, "llc": 3, "recommend": 3, "canon": 2, "minute": 2, "provider": 3, "optional": 3, "dictionary": 4, "accounting": 3, "manufacturing": 5, "sections": 2, "fishing": 2, "effort": 2, "fantasy": 3, "letters": 2, "motor": 2, "professor": 3, "context": 2, "install": 2, "apparel": 3, "generally": 4, "continued": 3, "techniques": 2, "ibm": 3, "johnson": 2, "quickly": 2, "dollars": 2, "websites": 2, "religion": 3, "driving": 2, "permission": 3, "surgery": 3, "measures": 2, "generation": 4, "kansas": 2, "chemical": 3, "doctor": 2, "reduce": 2, "himself": 2, "component": 3, "enable": 3, "exercise": 3, "santa": 2, "guarantee": 3, "leader": 2, "diamond": 2, "israel": 3, "processes": 3, "servers": 2, "alone": 2, "meetings": 2, "seconds": 2, "arizona": 4, "keyword": 2, "interests": 2, "congress": 2, "fuel": 2, "username": 3, "produced": 2, "italian": 3, "paperback": 3, "classifieds": 3, "supported": 3, "pocket": 2, "freedom": 2, "argument": 3, "competition": 4, "creating": 3, "premium": 3, "providers": 3, "characters": 3, "attorney": 3, "upgrade": 2, "factor": 2, "growing": 2, "thousands": 2, "apartments": 3, "hearing": 2, "eastern": 2, "auctions": 2, "therapy": 3, "entries": 2, "generated": 4, "upper": 2, "administrative": 5, "serious": 3, "samsung": 2, "limit": 2, "began": 2, "louis": 2, "errors": 2, "efforts": 2, "informed": 2, "ac": 2, "quantity": 3, "urban": 2, "practices": 2, "sorted": 2, "reporting": 3, "essential": 3, "myself": 2, "platform": 2, "affiliate": 4, "labor": 2, "immediately": 5, "admin": 2, "nursing": 2, "defense": 2, "machines": 2, "designated": 4, "heavy": 2, "covered": 2, "recovery": 3, "integrated": 4, "configuration": 5, "merchant": 2, "comprehensive": 4, "expert": 2, "universal": 4, "protect": 2, "solid": 2, "cds": 2, "presentation": 4, "languages": 3, "became": 2, "orange": 2, "compliance": 3, "vehicles": 3, "prevent": 2, "campaign": 2, "marine": 2, "improvement": 3, "vs": 2, "guitar": 2, "finding": 2, "pennsylvania": 4, "examples": 3, "ipod": 2, "saying": 2, "spirit": 2, "challenge": 2, "motorola": 4, "acceptance": 3, "strategies": 3, "affairs": 2, "intended": 3, "towards": 2, "hire": 2, "election": 3, "suggest": 2, "charges": 2, "affiliates": 4, "reasons": 2, "magic": 2, "talking": 2, "latin": 2, "multimedia": 5, "avoid": 2, "certified": 3, "manage": 2, "corner": 2, "computing": 3, "oregon": 3, "element": 3, "virus": 2, "abuse": 2, "interactive": 4, "requests": 2, "separate": 3, "quarter": 2, "procedure": 3, "leadership": 3, "tables": 2, "define": 2, "racing": 2, "religious": 3, "breakfast": 2, "column": 2, "developer": 4, "identify": 4, "avenue": 3, "missing": 2, "approximately": 5, "domestic": 3, "recommendations": 5, "houston": 2, "comparison": 4, "mental": 2, "moment": 2, "extended": 3, "sequence": 2, "attack": 2, "sorry": 2, "centers": 2, "opening": 3, "damage": 2, "reserve": 2, "recipes": 3, "gamma": 2, "plastic": 2, "produce": 2, "counter": 2, "failure": 2, "follows": 2, "eu": 2, "weekend": 2, "dollar": 2, "ontario": 4, "automatically": 5, "minnesota": 4, "native": 2, "williams": 2, "movement": 2, "printing": 2, "baseball": 2, "approval": 3, "contacts": 2, "cc": 2, "jesus": 2, "readers": 2, "jackson": 2, "equal": 2, "adventure": 3, "matching": 2, "offering": 3, "profit": 2, "leaders": 2, "posters": 2, "institutions": 4, "assistant": 3, "variable": 4, "ave": 2, "dj": 2, "advertisement": 4, "expect": 2, "parking": 2, "headlines": 2, "yesterday": 3, "compared": 2, "determined": 3, "wholesale": 2, "workshop": 2, "russia": 2, "extension": 3, "seattle": 3, "statements": 2, "golden": 2, "completely": 3, "lighting": 2, "senate": 2, "forces": 2, "funny": 2, "brother": 2, "portable": 3, "electrical": 4, "applicable": 4, "returned": 2, "pattern": 2, "theatre": 3, "laser": 2, "earlier": 3, "manufacturers": 5, "sponsor": 2, "classical": 3, "icon": 2, "warranty": 3, "dedicated": 4, "indiana": 4, "direction": 3, "harry": 2, "basketball": 3, "objects": 2, "delete": 2, "evening": 3, "assembly": 3, "nuclear": 3, "taxes": 2, "signal": 2, "criminal": 3, "issued": 2, "sexual": 3, "wisconsin": 3, "powerful": 3, "obtained": 2, "flower": 2, "personnel": 3, "supplied": 2, "identified": 4, "opinions": 3, "promote": 2, "stated": 2, "hawaii": 3, "professionals": 4, "appears": 2, "carry": 2, "decided": 3, "covers": 2, "hr": 2, "advantage": 3, "hello": 2, "designs": 2, "maintain": 2, "tourism": 3, "priority": 4, "newsletters": 3, "adults": 2, "savings": 2, "graphic": 2, "atom": 2, "payments": 2, "estimated": 4, "binding": 2, "ended": 2, "winning": 2, "anonymous": 4, "iron": 2, "miscellaneous": 5, "prepared": 2, "dining": 2, "alert": 2, "integration": 4, "atlanta": 3, "dakota": 3, "interview": 3, "framework": 2, "installed": 2, "credits": 2, "clearly": 2, "handle": 2, "criteria": 4, "massachusetts": 4, "diego": 3, "associate": 4, "behavior": 3, "enlarge": 2, "frequently": 3, "revenue": 3, "measure": 2, "changing": 2, "duty": 2, "discussions": 3, "festival": 3, "laboratory": 4, "ocean": 2, "experts": 2, "iowa": 3, "whatever": 3, "laptop": 2, "vintage": 2, "exactly": 3, "explore": 2, "maryland": 3, "concept": 2, "nearly": 2, "eligible": 4, "checkout": 2, "reality": 4, "forgot": 2, "handling": 2, "origin": 3, "gaming": 2, "billion": 2, "destination": 4, "scotland": 2, "faster": 2, "intelligence": 4, "dallas": 2, "nations": 2, "followed": 2, "specifications": 5, "broken": 2, "alaska": 3, "battle": 2, "residential": 4, "anime": 3, "decisions": 3, "industries": 3, "protocol": 3, "query": 2, "partnership": 3, "editorial": 5, "expression": 3, "equity": 3, "provisions": 3, "wire": 2, "principles": 3, "suggestions": 3, "rural": 2, "replacement": 3, "strategic": 3, "economics": 4, "acid": 2, "compatible": 4, "apartment": 3, "zero": 2, "speaker": 2, "netherlands": 3, "obtain": 2, "bc": 2, "consulting": 3, "recreation": 4, "offices": 2, "designer": 3, "remain": 2, "managed": 2, "pr": 2, "marriage": 2, "korea": 3, "participants": 4, "secret": 2, "kelly": 2, "negative": 3, "austin": 2, "favorites": 3, "toronto": 3, "theater": 3, "missouri": 3, "andrew": 2, "perform": 2, "healthy": 2, "translation": 3, "estimates": 3, "assets": 2, "injury": 3, "joseph": 2, "ministry": 3, "drivers": 2, "lawyer": 2, "figures": 2, "married": 2, "protected": 3, "proposal": 3, "sharing": 2, "philadelphia": 5, "portal": 2, "waiting": 2, "birthday": 2, "beta": 2, "gratis": 2, "banking": 2, "officials": 3, "brian": 2, "toward": 2, "slightly": 2, "assist": 2, "conduct": 2, "contained": 2, "lingerie": 3, "legislation": 4, "calling": 2, "parameters": 4, "serving": 2, "profiles": 2, "miami": 3, "comics": 2, "matters": 2, "houses": 2, "postal": 2, "relationships": 4, "tennessee": 3, "controls": 2, "breaking": 2, "combined": 2, "ultimate": 3, "representative": 5, "frequency": 3, "introduced": 3, "minor": 2, "finish": 2, "departments": 3, "residents": 3, "noted": 2, "displayed": 2, "reduced": 2, "physics": 2, "performed": 2, "extreme": 2, "samples": 2, "davis": 2, "daniel": 2, "reviewed": 2, "forecast": 2, "removed": 2, "singles": 2, "administrator": 5, "cycle": 2, "amounts": 2, "contain": 2, "accuracy": 4, "dual": 2, "mg": 2, "pharmacy": 3, "brazil": 2, "creation": 3, "static": 2, "hunter": 2, "addresses": 3, "lady": 2, "crystal": 2, "famous": 2, "writer": 2, "chairman": 2, "violence": 3, "oklahoma": 4, "speakers": 2, "academy": 4, "dynamic": 3, "gender": 2, "permanent": 3, "agriculture": 4, "cleaning": 2, "constitutes": 3, "portfolio": 4, "practical": 3, "delivered": 3, "collectibles": 4, "infrastructure": 4, "exclusive": 3, "concerns": 2, "colour": 2, "vendor": 2, "originally": 5, "intel": 2, "utilities": 4, "philosophy": 4, "regulation": 4, "officers": 3, "reduction": 3, "referred": 2, "supports": 2, "nutrition": 3, "recording": 3, "regions": 2, "junior": 2, "meaning": 2, "secondary": 4, "wonderful": 3, "ladies": 2, "henry": 2, "ticket": 2, "announced": 2, "agreed": 2, "prevention": 3, "soccer": 2, "import": 2, "posting": 2, "presence": 2, "instant": 2, "mentioned": 2, "automatic": 4, "healthcare": 2, "viewing": 2, "maintained": 2, "increasing": 3, "majority": 4, "connected": 3, "directors": 3, "aspects": 2, "austria": 3, "ahead": 2, "participation": 5, "utility": 4, "preview": 2, "manner": 2, "matrix": 2, "containing": 3, "combination": 4, "amendment": 3, "despite": 2, "guaranteed": 3, "turkey": 2, "libraries": 3, "proper": 2, "distributed": 4, "degrees": 2, "singapore": 3, "enterprises": 4, "delta": 2, "seeking": 2, "inches": 2, "phoenix": 2, "convention": 3, "principal": 3, "daughter": 2, "standing": 2, "comfort": 2, "colors": 2, "cisco": 2, "ordering": 3, "alpha": 2, "appeal": 2, "bonus": 2, "certification": 5, "previously": 4, "bookmark": 2, "buildings": 2, "specials": 2, "disney": 2, "household": 2, "batteries": 3, "adobe": 3, "smoking": 2, "bbc": 3, "becomes": 2, "alabama": 4, "improved": 2, "achieve": 2, "positions": 3, "subscription": 3, "dealer": 2, "contemporary": 5, "utah": 2, "nearby": 2, "carried": 2, "happen": 2, "exposure": 3, "panasonic": 4, "signature": 3, "gambling": 3, "refer": 2, "miller": 2, "provision": 3, "outdoors": 2, "luxury": 3, "certainly": 3, "indeed": 2, "newspaper": 3, "circuit": 2, "layer": 2, "printed": 2, "removal": 3, "easier": 3, "liability": 5, "trademark": 2, "printers": 2, "adding": 2, "kentucky": 3, "mostly": 2, "eric": 2, "taylor": 2, "factory": 3, "interior": 4, "revised": 2, "americans": 4, "optical": 3, "promotion": 3, "relative": 3, "amazing": 3, "identity": 4, "conversion": 3, "feeling": 2, "hidden": 2, "reasonable": 4, "victoria": 4, "serial": 3, "relief": 2, "revision": 3, "broadband": 2, "influence": 3, "ratio": 3, "importance": 3, "onto": 2, "planet": 2, "webmaster": 3, "copies": 2, "recipe": 3, "permit": 2, "seeing": 2, "dna": 3, "tennis": 2, "prescription": 3, "bedroom": 2, "empty": 2, "instance": 2, "licensed": 2, "orlando": 3, "specifically": 4, "bureau": 2, "sql": 3, "represent": 3, "conservation": 4, "ideal": 2, "recorded": 3, "pieces": 2, "finished": 2, "dinner": 2, "lawyers": 2, "sydney": 2, "ss": 2, "discover": 3, "ap": 2, "patterns": 2, "boxes": 2, "louisiana": 5, "javascript": 3, "advisor": 3, "marketplace": 3, "evil": 2, "aware": 2, "wilson": 2, "evolution": 4, "irish": 2, "certificates": 4, "objectives": 3, "stations": 2, "suggested": 3, "gps": 3, "remains": 2, "acc": 3, "greatest": 2, "concerned": 2, "euro": 2, "operator": 4, "structures": 2, "generic": 3, "encyclopedia": 6, "usage": 2, "continuing": 4, "census": 2, "interracial": 4, "competitive": 4, "exist": 2, "transit": 2, "suppliers": 3, "compact": 2, "poetry": 3, "tracking": 2, "angel": 2, "keeping": 2, "preparation": 4, "attempt": 2, "receiving": 3, "matches": 2, "accordance": 3, "engines": 2, "forget": 2, "array": 2, "discussed": 2, "accurate": 3, "stephen": 2, "elizabeth": 4, "climate": 2, "reservations": 4, "playstation": 3, "alcohol": 3, "instruction": 3, "managing": 3, "annotation": 4, "sister": 2, "differences": 4, "walking": 2, "explain": 2, "smaller": 2, "newest": 2, "establish": 3, "happened": 2, "expressed": 2, "extent": 2, "lesbians": 3, "paragraph": 3, "mathematics": 4, "aol": 3, "compensation": 4, "ce": 2, "export": 2, "managers": 3, "aircraft": 2, "modules": 2, "sweden": 2, "conflict": 2, "conducted": 3, "versions": 2, "employer": 3, "occur": 2, "percentage": 3, "mississippi": 4, "describe": 2, "concern": 2, "backup": 2, "requested": 3, "citizens": 3, "connecticut": 4, "heritage": 3, "personals": 3, "immediate": 4, "holding": 2, "trouble": 2, "kevin": 2, "agricultural": 5, "expand": 2, "supporting": 3, "audience": 3, "assigned": 2, "jordan": 2, "collections": 3, "ages": 2, "participate": 4, "specialist": 3, "affect": 2, "virgin": 2, "experienced": 4, "investigation": 5, "institution": 4, "directed": 3, "dealers": 2, "searching": 2, "sporting": 2, "helping": 2, "affected": 3, "totally": 3, "expenses": 3, "indicate": 3, "proceedings": 3, "favourite": 3, "transmission": 3, "anderson": 3, "characteristics": 5, "organic": 3, "experiences": 5, "albums": 2, "extremely": 3, "contracts": 2, "hosted": 2, "diseases": 3, "concerning": 3, "developers": 4, "equivalent": 4, "chemistry": 3, "tony": 2, "neighborhood": 3, "nevada": 3, "thailand": 2, "variables": 4, "agenda": 3, "anyway": 3, "continues": 3, "advisory": 4, "curriculum": 4, "logic": 2, "template": 2, "syncopation": 4, "syllable": 3, "phonetic": 3, "rhythm": 2, "cadence": 2 };
var SYLLABLE_COUNTS = { ...WEB_WORDS, ...LYRIC_WORDS };
var cmudictLexicon_default = SYLLABLE_COUNTS;

// src/utils/syllableMath.js
function countBaseSyllables(word) {
  if (!word) return 0;
  let w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (cmudictLexicon_default[w] != null) return cmudictLexicon_default[w];
  if (w.length <= 2) return 1;
  w = w.replace(/tions?$/, "X").replace(/sions?$/, "X");
  w = w.replace(/([^td])ed$/, "$1");
  const stemEs = w.replace(/es$/, "");
  if (/[aeiouy]/.test(stemEs)) w = stemEs;
  else {
    const stemE = w.replace(/e$/, "");
    if (/[aeiouy]/.test(stemE)) w = stemE;
  }
  w = w.replace(/ious$/, "X").replace(/eous$/, "X").replace(/uous$/, "X");
  const vowelGroups = w.match(/[aeiouyX]+/g);
  return Math.max(1, vowelGroups ? vowelGroups.length : 1);
}
function elongationWeight(word) {
  const elongated = /(.)\1{2,}/.test(word);
  const vowelStretch = /[aeiou]{3,}/.test(word.toLowerCase());
  if (elongated || vowelStretch) return 0.5;
  return 0;
}
function contractionReduction(word) {
  const apostrophes = (word.match(/'/g) || []).length;
  return apostrophes * 0.5;
}
function wordWeight(word) {
  const base = countBaseSyllables(word);
  const elong = elongationWeight(word);
  const contract = contractionReduction(word);
  return Math.max(0.5, base + elong - contract);
}
function lineWeight(line) {
  const words = line.trim().split(/\s+/).filter(Boolean);
  return words.reduce((sum, w) => sum + wordWeight(w), 0);
}
function severityBand(delta) {
  const abs = Math.abs(delta);
  if (abs === 0) return { band: "green", label: "LOCKED" };
  if (abs <= 2) return { band: "amber", label: delta > 0 ? "TIGHT" : "LOOSE" };
  return { band: "red", label: delta > 0 ? "SPILLOVER" : "DEAD ZONE" };
}
function syllableCapacityPerBar(bpm, densityProfile = "standard", beatsPerBar = 4) {
  const BASE_DENSITY = {
    ballad: 1,
    folk: 1.5,
    standard: 2,
    rap: 3,
    dense: 4
  };
  const density = BASE_DENSITY[densityProfile] ?? BASE_DENSITY.standard;
  const bpmScalar = bpm > 0 ? Math.max(0.8, Math.min(1.15, bpm / 120)) : 1;
  return Math.round(beatsPerBar * density * bpmScalar);
}

// src/lib/pacingLadder.js
var PACING_RUNGS = [
  { key: "normal", label: "NORMAL", rank: 0, sep: "\xB7", desc: "standard syllable dot" },
  { key: "tight", label: "TIGHT", rank: 1, sep: "", desc: "squeezed, no separator" },
  { key: "hyphen", label: "HYPHEN", rank: 2, sep: "-", desc: "explicit hyphen" },
  { key: "drawn_out", label: "DRAWN OUT", rank: 3, sep: "\u2014", desc: "stretched em-dash" }
];
var PACING_BY_KEY = Object.fromEntries(PACING_RUNGS.map((r) => [r.key, r]));
function pacingRank(key) {
  return PACING_BY_KEY[key]?.rank ?? 0;
}
function hasVowelStretch(word) {
  if (!word) return false;
  const stripped = String(word).replace(/[-!.,;:?]+$/, "");
  return /(.)\1{2,}/.test(stripped);
}

// src/utils/phoneticsEngine.js
function countSyllables(word) {
  return Math.round(lineWeight(word));
}
function detectPacing(word) {
  if (!word) return { rung: "normal", flag: null };
  const stripped = word.replace(/[-!.,;:?]+$/, "");
  if (stripped.includes("\u2026") || stripped.includes("...")) {
    return { rung: "drawn_out", flag: null };
  }
  if (/-/.test(stripped)) {
    return { rung: "hyphen", flag: null };
  }
  if (/'/.test(stripped)) {
    const contractions = /^(it's|don't|can't|won't|i'm|you're|they're|we're|he's|she's|that's|what's|there's|i've|you've|we've|they've|i'd|you'd|he'd|she'd|we'd|they'd|i'll|you'll|he'll|she'll|we'll|they'll|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't|doesn't|didn't|wouldn't|couldn't|shouldn't|mustn't|let's|who's|how's|here's)$/i;
    if (contractions.test(stripped)) {
      return { rung: "normal", flag: null };
    }
    return { rung: "tight", flag: "apostrophe_ambiguity" };
  }
  return { rung: "normal", flag: null };
}
function detectStress(word) {
  if (!word) return { hasStress: false, syllable: null, totalSyllables: null };
  const clean = word.replace(/[-!.,;:?…]+$/, "");
  const hasMixedLower = /[a-z][A-Z]/.test(clean);
  const hasAllCaps = /[A-Z]{2,}[a-z]/.test(clean) || /[a-z][A-Z]{2,}/.test(clean);
  if (!hasMixedLower && !hasAllCaps && !/[A-Z]/.test(clean.slice(1))) {
    return { hasStress: false, syllable: null, totalSyllables: countSyllables(clean.toLowerCase()) };
  }
  const syllables = countSyllables(clean.toLowerCase());
  const chars = clean.split("");
  let capsPos = -1;
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === chars[i].toUpperCase() && chars[i] !== chars[i].toLowerCase()) {
      capsPos = i;
      break;
    }
  }
  const totalChars = clean.length;
  const syllableIndex = syllables > 1 && totalChars > 0 ? Math.min(Math.ceil(capsPos / totalChars * syllables), syllables) : 1;
  return {
    hasStress: true,
    syllable: syllableIndex,
    totalSyllables: syllables,
    label: `syllable ${syllableIndex} of ${syllables}`
  };
}

// src/lib/deliveryPrediction.js
var SCHEMA_VERSION = "psds-v1";
var DEFAULT_BEATS_PER_BAR = 4;
var DEFAULT_BARS_PER_LINE = 1;
function secondsPerBar(bpm, beatsPerBar = DEFAULT_BEATS_PER_BAR) {
  return bpm > 0 ? 60 / bpm * beatsPerBar : 0.5 * beatsPerBar;
}
function round3(n) {
  return Math.round(n * 1e3) / 1e3;
}
function splitSyllables(word, rungKey) {
  if (!word) return [""];
  const stripped = String(word).replace(/[-!.,;:?]+$/, "");
  if (rungKey === "hyphen") return stripped.split("-").filter(Boolean);
  if (rungKey === "drawn_out") return stripped.split(/[….\s]{2,}|…/).map((s) => s.trim()).filter(Boolean);
  if (rungKey === "tight") return stripped.split("'").filter(Boolean);
  return [stripped];
}
var DOUBLED_STOP_STANDARD_WORDS = /* @__PURE__ */ new Set(["add", "egg", "butt"]);
function hasTrailingConsonant(word) {
  if (!word) return false;
  const stripped = String(word).replace(/[-!.,;:?]+$/, "").trim();
  if (DOUBLED_STOP_STANDARD_WORDS.has(stripped.toLowerCase())) return false;
  return /([ptkbdgc])\1$/i.test(stripped);
}
function deriveSignature({ rungKey, stretch, hasStress, trailing, emphasis }) {
  if (stretch) return "sustained";
  if (rungKey === "drawn_out") return "drawn_out";
  if (rungKey === "hyphen") return "broken";
  if (rungKey === "tight") return "compressed_elided";
  if (hasStress && emphasis === "forceful") return "stressed_peak";
  if (trailing) return "terminal_landed";
  return "normal";
}
function normSection(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function parseLines(lyricsText, knownSections = null) {
  const out = [];
  let section = null;
  for (const raw of (lyricsText || "").split("\n")) {
    const trimmed = raw.trim();
    if (/^\[.+\]$/.test(trimmed)) {
      const candidate = trimmed.replace(/[\[\]]/g, "");
      if (!knownSections || knownSections.has(normSection(candidate))) {
        section = candidate;
      }
      continue;
    }
    if (!trimmed) continue;
    const lyricOnly = trimmed.replace(/\[[^\]]*\]/g, "").trim();
    if (!lyricOnly) continue;
    out.push({ text: lyricOnly, section });
  }
  return out;
}
function groupLinesBySection(lines) {
  const groups = [];
  let current = null;
  for (const line of lines) {
    if (!current || current.section !== line.section) {
      current = { section: line.section, lines: [] };
      groups.push(current);
    }
    current.lines.push(line);
  }
  return groups;
}
function buildLine({ line, lineIndex, ordinal, section, lineStart, lineEnd, bpm, barsPerLine }) {
  const text = line.text;
  const wordsRaw = text.split(/\s+/).filter(Boolean);
  const wordAnalysis = wordsRaw.map((w) => {
    const pacing = detectPacing(w);
    const stress = detectStress(w);
    const stretch = hasVowelStretch(w);
    const trailing = hasTrailingConsonant(w);
    const cleaned = w.replace(/[-!.,;:?…]+$/, "");
    const emphasis = stress.hasStress && /[A-Z]{2,}/.test(cleaned) ? "forceful" : "normal";
    const sylls = splitSyllables(w, pacing.rung);
    return {
      word: w,
      syllables: sylls,
      pacing: pacing.rung,
      pacing_rung: pacingRank(pacing.rung),
      stress_syllable: stress.hasStress ? Math.max(0, (stress.syllable || 1) - 1) : null,
      emphasis,
      flags: [
        ...pacing.flag === "apostrophe_ambiguity" ? ["APOSTROPHE_AMB"] : [],
        ...stretch ? ["VOWEL_STRETCH"] : []
      ],
      predicted_signature: deriveSignature({
        rungKey: pacing.rung,
        stretch,
        hasStress: stress.hasStress,
        trailing,
        emphasis
      })
    };
  });
  const syllableCount = Math.round(lineWeight(text));
  const capacity = syllableCapacityPerBar(bpm) * barsPerLine;
  const delta = syllableCount - capacity;
  const state = severityBand(delta).label;
  const lineDuration = Math.max(0, lineEnd - lineStart);
  const totalWordSyllables = wordAnalysis.reduce((s, w) => s + Math.max(1, w.syllables.length), 0) || 1;
  let cursor = lineStart;
  const words = wordAnalysis.map((wa) => {
    const wSyl = Math.max(1, wa.syllables.length);
    const dur = wSyl / totalWordSyllables * lineDuration;
    const onset = cursor;
    cursor += dur;
    return {
      ...wa,
      predicted_onset_sec: round3(onset),
      predicted_duration_sec: round3(dur)
    };
  });
  let dominant = "normal";
  for (const w of wordAnalysis) {
    if (pacingRank(w.pacing) > pacingRank(dominant)) dominant = w.pacing;
  }
  return {
    line_index: lineIndex,
    ordinal,
    section: section || null,
    text,
    syllable_count: syllableCount,
    capacity,
    delta,
    state,
    dominant_pacing: dominant,
    predicted_start_sec: round3(lineStart),
    predicted_end_sec: round3(lineEnd),
    words
  };
}
function buildSummary(lines) {
  if (!lines.length) {
    return { totalLines: 0, totalWords: 0, signatureDistribution: {}, stretchWords: 0, flaggedWords: 0 };
  }
  const sigCounts = {};
  let stretchWords = 0;
  let flaggedWords = 0;
  let totalWords = 0;
  for (const l of lines) {
    for (const w of l.words) {
      totalWords++;
      sigCounts[w.predicted_signature] = (sigCounts[w.predicted_signature] || 0) + 1;
      if (w.flags.includes("VOWEL_STRETCH")) stretchWords++;
      if (w.flags.length) flaggedWords++;
    }
  }
  let anchored = 0, interpolated = 0, extrapolated = 0, estimated = 0;
  for (const l of lines) {
    if (l.confidence_status === "anchored") anchored++;
    else if (l.confidence_status === "interpolated") interpolated++;
    else if (l.confidence_status === "extrapolated") extrapolated++;
    else estimated++;
  }
  return {
    totalLines: lines.length,
    totalWords,
    signatureDistribution: sigCounts,
    stretchWords,
    flaggedWords,
    anchored,
    interpolated,
    extrapolated,
    estimated
  };
}
var __startSecWarned = false;
function normalizeAnchors(anchors2) {
  if (!Array.isArray(anchors2)) return anchors2;
  let sawLegacy = false;
  const out = anchors2.map((a) => {
    if (!a || typeof a !== "object") return a;
    if (a.anchored_start_sec == null && a.start_sec != null) {
      sawLegacy = true;
      return { ...a, anchored_start_sec: a.start_sec };
    }
    return a;
  });
  if (sawLegacy && !__startSecWarned) {
    __startSecWarned = true;
    console.warn(
      "[deliveryPrediction] anchors used legacy `start_sec` field \u2014 normalized to `anchored_start_sec`. Update the source intent file to the canonical field name."
    );
  }
  return out;
}
function applyAnchors(lines, anchors2, barDuration) {
  if (!anchors2 || anchors2.length === 0) {
    return lines.map((l) => ({ ...l, confidence_status: "estimated" }));
  }
  const sorted = [...anchors2].sort((a, b) => a.line_index - b.line_index);
  const anchorByLine = new Map(sorted.map((a) => [a.line_index, a]));
  const out = lines.map((l, i) => {
    const a = anchorByLine.get(i);
    if (a) {
      const dur = l.predicted_end_sec - l.predicted_start_sec;
      return {
        ...l,
        predicted_start_sec: round3(a.anchored_start_sec),
        predicted_end_sec: round3(a.anchored_start_sec + dur),
        confidence_status: "anchored"
      };
    }
    return { ...l, confidence_status: "estimated" };
  });
  for (let k = 0; k < sorted.length - 1; k++) {
    const a = sorted[k], b = sorted[k + 1];
    const la = a.line_index, lb = b.line_index;
    if (lb - la <= 1) continue;
    const span = b.anchored_start_sec - a.anchored_start_sec;
    const step = span / (lb - la);
    for (let i = la + 1; i < lb; i++) {
      if (i < 0 || i >= out.length) continue;
      const onset = a.anchored_start_sec + (i - la) * step;
      out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + step), confidence_status: "interpolated" };
    }
  }
  const first = sorted[0];
  for (let i = first.line_index - 1; i >= 0; i--) {
    const onset = out[i + 1].predicted_start_sec - barDuration;
    out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + barDuration), confidence_status: "extrapolated" };
  }
  const last = sorted[sorted.length - 1];
  for (let i = last.line_index + 1; i < out.length; i++) {
    const onset = out[i - 1].predicted_start_sec + barDuration;
    out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + barDuration), confidence_status: "extrapolated" };
  }
  return out;
}
function rollupConfidence(lines) {
  if (!lines.length) return "estimated";
  let anchored = 0, interpolated = 0, extrapolated = 0, estimated = 0;
  for (const l of lines) {
    if (l.confidence_status === "anchored") anchored++;
    else if (l.confidence_status === "interpolated") interpolated++;
    else if (l.confidence_status === "extrapolated") extrapolated++;
    else estimated++;
  }
  if (anchored === lines.length) return "anchored";
  if (interpolated + anchored === lines.length) return "interpolated";
  if (estimated === 0) return "extrapolated";
  return "estimated";
}
function buildDeliveryPrediction({ lyrics: lyrics2, bpm, arrangementStructure, trackName, barsPerLine = DEFAULT_BARS_PER_LINE, anchors: anchors2, bpmSource = null, crossCheck = null }) {
  if (!lyrics2 || !String(lyrics2).trim() || !bpm) return null;
  const spb = secondsPerBar(bpm);
  const barDuration = barsPerLine * spb;
  const sections = Array.isArray(arrangementStructure) ? arrangementStructure : [];
  const byName = /* @__PURE__ */ new Map();
  sections.forEach((s) => {
    if (s?.name) byName.set(String(s.name).toLowerCase(), s);
  });
  const knownSections = new Set(sections.map((s) => normSection(s?.name)).filter(Boolean));
  const lines = parseLines(lyrics2, knownSections);
  if (!lines.length) return null;
  const groups = groupLinesBySection(lines);
  let cumulativeSec = 0;
  const outLines = [];
  let lineIndex = 0;
  for (const group of groups) {
    const declared = group.section ? byName.get(group.section.toLowerCase()) : null;
    const anchorSec = declared && declared.start_sec != null ? declared.start_sec : cumulativeSec;
    const groupDuration = group.lines.length * barsPerLine * spb;
    group.lines.forEach((line, j) => {
      const lineStart = anchorSec + j * barsPerLine * spb;
      const lineEnd = lineStart + barsPerLine * spb;
      outLines.push(buildLine({
        line,
        lineIndex,
        ordinal: lineIndex + 1,
        section: group.section,
        lineStart,
        lineEnd,
        bpm,
        barsPerLine
      }));
      lineIndex++;
    });
    cumulativeSec = anchorSec + groupDuration;
  }
  const safeAnchors = anchors2 && Array.isArray(anchors2) ? normalizeAnchors(anchors2) : anchors2;
  const anchored = safeAnchors && Array.isArray(safeAnchors) ? applyAnchors(outLines, safeAnchors, barDuration) : outLines.map((l) => ({ ...l, confidence_status: "estimated" }));
  return {
    schema_version: SCHEMA_VERSION,
    track_name: trackName || null,
    bpm,
    bpm_source: bpmSource,
    cross_check: crossCheck,
    bars_per_line: barsPerLine,
    seconds_per_bar: round3(spb),
    confidence: rollupConfidence(anchored),
    lines: anchored,
    summary: buildSummary(anchored)
  };
}

// src/lib/timingAudit.js
function normText(s) {
  return String(s || "").replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function tsToSec(ts) {
  if (ts == null) return null;
  const parts = String(ts).trim().split(":");
  if (parts.length === 0 || parts.some((p) => !/^\d+([.,]\d+)?$/.test(p))) return null;
  const nums = parts.map((p, i) => parseFloat(i === parts.length - 1 ? p.replace(",", ".") : p));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  let seconds = 0;
  for (let i = 0; i < nums.length; i++) {
    seconds += nums[i] * Math.pow(60, nums.length - 1 - i);
  }
  return seconds;
}
function parseLrcSrt(rawText, lyricsText) {
  if (!rawText || !String(rawText).trim()) return [];
  const raw = String(rawText).trim();
  const lyricLines = String(lyricsText || "").split("\n").map((l) => l.replace(/\[[^\]]*\]/g, "").trim()).filter((l) => l.length > 0);
  const normLyrics = lyricLines.map(normText);
  const entries = [];
  const isSrt = /-->/.test(raw);
  if (isSrt) {
    const blocks = raw.split(/\n\s*\n/);
    for (const block2 of blocks) {
      const lines = block2.split("\n").filter((l) => l.trim());
      if (lines.length < 2) continue;
      let i = 0;
      if (/^\d+$/.test(lines[0].trim())) i = 1;
      const timeLine = lines[i];
      const tm = timeLine.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/);
      if (!tm) continue;
      const start = tsToSec(tm[1]);
      const end = tsToSec(tm[2]);
      const text = lines.slice(i + 1).join(" ").trim();
      if (start != null && text) entries.push({ text, start_sec: start, end_sec: end });
    }
  } else {
    for (const line of raw.split("\n")) {
      const matches = [...line.matchAll(/\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]/g)];
      if (matches.length === 0) continue;
      const text = line.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, "").trim();
      for (const m of matches) {
        const start = tsToSec(m[1]);
        if (start != null && text) entries.push({ text, start_sec: start, end_sec: null });
      }
    }
    for (let i = 0; i < entries.length; i++) {
      entries[i].end_sec = i + 1 < entries.length ? entries[i + 1].start_sec : entries[i].start_sec + 2;
    }
  }
  if (entries.length === 0) return [];
  const used = /* @__PURE__ */ new Set();
  const out = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const norm = normText(e.text);
    let lineIndex = -1;
    if (norm) {
      for (let j = 0; j < normLyrics.length; j++) {
        if (used.has(j)) continue;
        if (normLyrics[j] === norm || normLyrics[j].includes(norm) || norm.includes(normLyrics[j])) {
          lineIndex = j;
          used.add(j);
          break;
        }
      }
    }
    if (lineIndex < 0) lineIndex = i;
    out.push({
      line_index: lineIndex,
      text: e.text,
      start_sec: Math.round(e.start_sec * 100) / 100,
      end_sec: e.end_sec != null ? Math.round(e.end_sec * 100) / 100 : null
    });
  }
  return out;
}
function resolveTimedLyrics(intent, deliveryPrediction) {
  const authored = Array.isArray(intent?.timed_lyrics) ? intent.timed_lyrics : [];
  if (authored.length > 0) return authored.map((a) => ({
    line_index: a.line_index,
    text: a.text ?? "",
    start_sec: a.start_sec,
    end_sec: a.end_sec,
    source: "authored"
  }));
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  return lines.map((l) => ({
    line_index: l.line_index,
    text: l.text ?? "",
    start_sec: l.predicted_start_sec,
    end_sec: l.predicted_end_sec,
    source: "predicted"
  }));
}
function deriveSpectralVocalOnsets(spectralAnalysis, deliveryPrediction) {
  if (!spectralAnalysis || spectralAnalysis.source !== "specno") return null;
  const elements = Array.isArray(spectralAnalysis.elements) ? spectralAnalysis.elements : [];
  const vocal = elements.find((e) => /vocal|lead_vocal|voice|vox|topline|sing/i.test(String(e.element || "")));
  const ts = vocal?.time_series;
  if (!Array.isArray(ts) || ts.length === 0) return null;
  const WINDOW = 0.25;
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  const out = /* @__PURE__ */ new Map();
  for (const l of lines) {
    const start = l.predicted_start_sec ?? 0;
    const end = l.predicted_end_sec ?? start + 1;
    let bStart = Math.max(0, Math.floor(start / WINDOW));
    let bEnd = Math.min(ts.length - 1, Math.floor(end / WINDOW));
    if (bEnd < bStart) bEnd = bStart;
    let maxVal = -Infinity, maxIdx = bStart;
    for (let b = bStart; b <= bEnd; b++) {
      if (ts[b] > maxVal) {
        maxVal = ts[b];
        maxIdx = b;
      }
    }
    out.set(l.line_index, Math.round(maxIdx * WINDOW * 100) / 100);
  }
  return out;
}
function gridFlag(delta) {
  if (delta == null || !isFinite(delta)) return "FIT";
  if (delta > 2) return "OVERFLOW";
  if (delta < -2) return "DEAD ZONE";
  return "FIT";
}
function buildTimingAudit({ intent, deliveryPrediction, spectralAnalysis, bpm, densityProfile = "standard" }) {
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  if (lines.length === 0 || !bpm) return null;
  const timed = resolveTimedLyrics(intent, deliveryPrediction);
  const timedByLine = /* @__PURE__ */ new Map();
  for (const t of timed) {
    if (t.start_sec != null) timedByLine.set(t.line_index, t);
  }
  const spectralOnsets = deriveSpectralVocalOnsets(spectralAnalysis, deliveryPrediction);
  const capPerBar = syllableCapacityPerBar(bpm, densityProfile);
  const barsPerLine = deliveryPrediction?.bars_per_line || 1;
  const out = lines.map((l) => {
    const authored = timedByLine.get(l.line_index);
    let start, end, source;
    if (authored && authored.source === "authored" && authored.start_sec != null) {
      start = authored.start_sec;
      end = authored.end_sec != null ? authored.end_sec : l.predicted_end_sec;
      source = "authored";
    } else if (l.confidence_status === "anchored") {
      start = l.predicted_start_sec;
      end = l.predicted_end_sec;
      source = "anchored";
    } else if (spectralOnsets && spectralOnsets.has(l.line_index)) {
      start = spectralOnsets.get(l.line_index);
      end = l.predicted_end_sec;
      source = "spectral";
    } else if (l.confidence_status === "interpolated") {
      start = l.predicted_start_sec;
      end = l.predicted_end_sec;
      source = "interpolated";
    } else {
      start = l.predicted_start_sec;
      end = l.predicted_end_sec;
      source = "predicted";
    }
    const syllables = l.syllable_count ?? Math.round(lineWeight(l.text || ""));
    const capacity = l.capacity ?? capPerBar * barsPerLine;
    const delta = syllables - capacity;
    return {
      line_index: l.line_index,
      text: l.text || "",
      start_sec: Math.round((start ?? 0) * 100) / 100,
      end_sec: Math.round((end ?? start ?? 0) * 100) / 100,
      syllables,
      capacity,
      delta,
      flag: gridFlag(delta),
      source
    };
  });
  const summary = {
    total: out.length,
    fit: out.filter((x) => x.flag === "FIT").length,
    overflow: out.filter((x) => x.flag === "OVERFLOW").length,
    dead_zone: out.filter((x) => x.flag === "DEAD ZONE").length,
    by_source: {
      authored: out.filter((x) => x.source === "authored").length,
      anchored: out.filter((x) => x.source === "anchored").length,
      spectral: out.filter((x) => x.source === "spectral").length,
      interpolated: out.filter((x) => x.source === "interpolated").length,
      predicted: out.filter((x) => x.source === "predicted").length
    }
  };
  return { lines: out, summary };
}
function buildTimingAuditForRoast({ intent, spectralAnalysis, trackName, densityProfile = "standard" }) {
  const bpm = Number(intent?.bpm) > 0 ? Number(intent.bpm) : 0;
  if (!bpm || !intent?.lyrics) return { timingAudit: null, deliveryPrediction: null };
  const deliveryPrediction = buildDeliveryPrediction({
    lyrics: intent.lyrics,
    bpm,
    arrangementStructure: intent?.arrangement_structure,
    trackName,
    anchors: Array.isArray(intent?.delivery_anchors) ? intent.delivery_anchors : void 0
  });
  const timingAudit = buildTimingAudit({ intent, deliveryPrediction, spectralAnalysis, bpm, densityProfile });
  return { timingAudit, deliveryPrediction };
}
function buildTimingAuditContextBlock(timingAudit) {
  if (!timingAudit || !Array.isArray(timingAudit.lines) || timingAudit.lines.length === 0) return "";
  const s = timingAudit.summary || {};
  const header = `TIMING AUDIT (pre-roast \xB7 ${s.total} lines \xB7 ${s.fit} fit / ${s.overflow} overflow / ${s.dead_zone} dead zone \xB7 sources: ${s.by_source?.authored || 0} authored, ${s.by_source?.anchored || 0} anchored, ${s.by_source?.spectral || 0} spectral, ${s.by_source?.interpolated || 0} interpolated, ${s.by_source?.predicted || 0} predicted):`;
  const rows = timingAudit.lines.map((l) => {
    const t = `${l.start_sec != null ? l.start_sec.toFixed(2) : "?"}-${l.end_sec != null ? l.end_sec.toFixed(2) : "?"}s`;
    return `L${l.line_index} [${l.source}] ${t} | ${l.syllables}/${l.capacity} \u2192 ${l.flag} | "${(l.text || "").slice(0, 60)}"`;
  }).join("\n");
  return `${header}
${rows}
ROLE: this audit grounds lyric-timing commentary in measured vs estimated drift.
- source=authored \u2192 artist pasted this line's time verbatim; drift from it is a delivery error.
- source=anchored \u2192 artist pinned this exact line in the Vocal DAWgI graph; drift from it is a delivery error, same as authored.
- source=spectral \u2192 SpecNo-measured vocal onset; drift is measured, flag as delta_mismatch.
- source=interpolated \u2192 sits between two real artist anchors (linear estimate, bounded but not directly measured); treat drift as informative, not a production issue.
- source=predicted \u2192 bar-math estimate with no anchor or measurement; do NOT treat timing gaps as production issues.
- OVERFLOW = too many syllables for the grid (pocket-crowding). DEAD ZONE = under-filled.`;
}

// __audit_test.mjs
var lyrics = `Slowww it down, feel the rush
Pursed my lips--you kept yours pressed
Quiet bllissss.. felt the hush
Oh whoa, Fly Daddy
Gave me wings`;
var srtBlock = `1
00:00:18,780 --> 00:00:20,494
Slowww it down, feel the rush

2
00:00:22,853 --> 00:00:26,927
Pursed my lips--you kept yours pressed

3
00:00:26,927 --> 00:00:31,000
Quiet bllissss.. felt the hush

4
00:00:44,560 --> 00:00:46,275
Oh whoa, Fly Daddy

5
00:00:46,950 --> 00:00:48,664
Gave me wings`;
var lrcBlock = `[00:18.78]Slowww it down, feel the rush
[00:22.85]Pursed my lips--you kept yours pressed
[00:26.92]Quiet bllissss.. felt the hush`;
var pass = 0;
var fail = 0;
function check(name, cond, extra) {
  if (cond) {
    pass++;
    console.log("PASS", name);
  } else {
    fail++;
    console.log("FAIL", name, extra ?? "");
  }
}
var srtParsed = parseLrcSrt(srtBlock, lyrics);
check("srt: parses 5 entries", srtParsed.length === 5, srtParsed.length);
check("srt: first entry start_sec correct (18.78)", Math.abs(srtParsed[0].start_sec - 18.78) < 0.01, srtParsed[0].start_sec);
check("srt: first entry matched line_index 0", srtParsed[0].line_index === 0, srtParsed[0].line_index);
check('srt: "Oh whoa, Fly Daddy" matched line_index 3', srtParsed.find((e) => e.text.includes("Oh whoa"))?.line_index === 3, JSON.stringify(srtParsed.map((e) => [e.text, e.line_index])));
check("srt: end_sec parsed (20.49)", Math.abs(srtParsed[0].end_sec - 20.494) < 0.01, srtParsed[0].end_sec);
var lrcParsed = parseLrcSrt(lrcBlock, lyrics);
check("lrc: parses 3 entries", lrcParsed.length === 3, lrcParsed.length);
check("lrc: derives end_sec from next start", Math.abs(lrcParsed[0].end_sec - 22.85) < 0.01, lrcParsed[0].end_sec);
check("lrc: last entry end_sec = start+2 fallback", Math.abs(lrcParsed[2].end_sec - (lrcParsed[2].start_sec + 2)) < 0.01, lrcParsed[2].end_sec);
check("empty input returns []", parseLrcSrt("", lyrics).length === 0);
check("garbage input returns []", parseLrcSrt("just some random text no timestamps", lyrics).length === 0);
var intentNoAuthored = { lyrics, bpm: 140, genre: "Trap", timed_lyrics: [] };
var { timingAudit: taPredicted, deliveryPrediction: dp } = buildTimingAuditForRoast({ intent: intentNoAuthored, spectralAnalysis: null, trackName: "Test Track" });
check("predicted: timingAudit non-null", !!taPredicted, taPredicted);
check("predicted: line count matches lyric lines (5)", taPredicted?.lines?.length === 5, taPredicted?.lines?.length);
check("predicted: all lines source=predicted", taPredicted?.lines?.every((l) => l.source === "predicted"), JSON.stringify(taPredicted?.lines?.map((l) => l.source)));
check("predicted: summary.by_source.predicted === total", taPredicted?.summary?.by_source?.predicted === taPredicted?.summary?.total);
var intentAuthored = { lyrics, bpm: 140, genre: "Trap", timed_lyrics: srtParsed };
var { timingAudit: taAuthored } = buildTimingAuditForRoast({ intent: intentAuthored, spectralAnalysis: null, trackName: "Test Track" });
check("authored: timingAudit non-null", !!taAuthored);
var authoredLine0 = taAuthored?.lines?.find((l) => l.line_index === 0);
check("authored: line 0 source=authored", authoredLine0?.source === "authored", authoredLine0);
check("authored: line 0 start_sec matches authored (18.78)", Math.abs((authoredLine0?.start_sec ?? -1) - 18.78) < 0.01, authoredLine0?.start_sec);
check("authored: summary.by_source.authored > 0", (taAuthored?.summary?.by_source?.authored ?? 0) > 0, taAuthored?.summary);
var fakeSpectralLocalDsp = { source: "local_dsp", elements: [{ element: "lead_vocal", time_series: new Array(400).fill(0).map((_, i) => i === 80 ? 0.9 : 0.1) }] };
var { timingAudit: taLocalDsp } = buildTimingAuditForRoast({ intent: intentNoAuthored, spectralAnalysis: fakeSpectralLocalDsp, trackName: "Test" });
check("local_dsp spectral gated out (no spectral source)", !taLocalDsp?.lines?.some((l) => l.source === "spectral"), JSON.stringify(taLocalDsp?.lines?.map((l) => l.source)));
var fakeSpectralSpecno = { source: "specno", elements: [{ element: "lead_vocal", time_series: new Array(400).fill(0).map((_, i) => 0.1) }] };
var { timingAudit: taSpecno } = buildTimingAuditForRoast({ intent: intentNoAuthored, spectralAnalysis: fakeSpectralSpecno, trackName: "Test" });
check("specno spectral produces source=spectral", taSpecno?.lines?.some((l) => l.source === "spectral"), JSON.stringify(taSpecno?.lines?.map((l) => l.source)));
var longLine = "a ".repeat(40).trim();
var intentOverflow = { lyrics: longLine, bpm: 200, genre: "Trap", timed_lyrics: [] };
var { timingAudit: taOverflow } = buildTimingAuditForRoast({ intent: intentOverflow, spectralAnalysis: null, trackName: "Test" });
check("overflow: at least one OVERFLOW flag for dense line at fast bpm", taOverflow?.lines?.some((l) => l.flag === "OVERFLOW"), JSON.stringify(taOverflow?.lines));
var block = buildTimingAuditContextBlock(taAuthored);
check("context block contains TIMING AUDIT header", block.includes("TIMING AUDIT"));
check("context block tags [authored]", block.includes("[authored]"));
check("context block has ROLE directive", block.includes("ROLE:"));
var { timingAudit: taNull1 } = buildTimingAuditForRoast({ intent: { lyrics, bpm: 0 }, spectralAnalysis: null, trackName: "Test" });
check("no bpm => timingAudit null", taNull1 === null, taNull1);
var { timingAudit: taNull2 } = buildTimingAuditForRoast({ intent: { lyrics: "", bpm: 140 }, spectralAnalysis: null, trackName: "Test" });
check("no lyrics => timingAudit null", taNull2 === null, taNull2);
console.log(`
${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
var anchors = [
  { line_index: 0, anchored_start_sec: 18.78, set_by: "artist", set_at: (/* @__PURE__ */ new Date()).toISOString(), method: "graph_tap" },
  { line_index: 4, anchored_start_sec: 60, set_by: "artist", set_at: (/* @__PURE__ */ new Date()).toISOString(), method: "graph_tap" }
];
var intentAnchored = { lyrics, bpm: 140, genre: "Trap", timed_lyrics: [], delivery_anchors: anchors };
var { timingAudit: taAnchor, deliveryPrediction: dpAnchor } = buildTimingAuditForRoast({ intent: intentAnchored, spectralAnalysis: null, trackName: "Anchor Test" });
check("anchor: deliveryPrediction line 0 confidence_status=anchored", dpAnchor?.lines?.[0]?.confidence_status === "anchored", dpAnchor?.lines?.[0]?.confidence_status);
check("anchor: deliveryPrediction line 4 confidence_status=anchored", dpAnchor?.lines?.[4]?.confidence_status === "anchored", dpAnchor?.lines?.[4]?.confidence_status);
check("anchor: deliveryPrediction line 2 (mid) confidence_status=interpolated", dpAnchor?.lines?.[2]?.confidence_status === "interpolated", dpAnchor?.lines?.[2]?.confidence_status);
var auditLine0 = taAnchor?.lines?.find((l) => l.line_index === 0);
var auditLine2 = taAnchor?.lines?.find((l) => l.line_index === 2);
var auditLine4 = taAnchor?.lines?.find((l) => l.line_index === 4);
check("audit: line 0 source=anchored (not lumped into predicted)", auditLine0?.source === "anchored", auditLine0);
check("audit: line 0 start_sec = 18.78 (the actual pinned time)", Math.abs((auditLine0?.start_sec ?? -1) - 18.78) < 0.01, auditLine0?.start_sec);
check("audit: line 4 source=anchored", auditLine4?.source === "anchored", auditLine4);
check("audit: line 4 start_sec = 60.0", Math.abs((auditLine4?.start_sec ?? -1) - 60) < 0.01, auditLine4?.start_sec);
check("audit: line 2 source=interpolated (not lumped into predicted)", auditLine2?.source === "interpolated", auditLine2);
check("audit: summary.by_source.anchored === 2", taAnchor?.summary?.by_source?.anchored === 2, taAnchor?.summary?.by_source);
check("audit: summary.by_source.interpolated === 2 (lines 1,3)", taAnchor?.summary?.by_source?.interpolated === 2, taAnchor?.summary?.by_source);
check("audit: summary.by_source.predicted === 0 (no pure-estimated lines left)", taAnchor?.summary?.by_source?.predicted === 0, taAnchor?.summary?.by_source);
var authoredOverAnchor = [{ line_index: 0, text: srtParsed[0].text, start_sec: 5, end_sec: 7 }];
var intentBoth = { lyrics, bpm: 140, genre: "Trap", timed_lyrics: authoredOverAnchor, delivery_anchors: anchors };
var { timingAudit: taBoth } = buildTimingAuditForRoast({ intent: intentBoth, spectralAnalysis: null, trackName: "Both Test" });
var bothLine0 = taBoth?.lines?.find((l) => l.line_index === 0);
check("priority: authored timed_lyrics beats an anchor on the same line", bothLine0?.source === "authored" && Math.abs(bothLine0.start_sec - 5) < 0.01, bothLine0);
var fakeSpectralSpecno2 = { source: "specno", elements: [{ element: "lead_vocal", time_series: new Array(400).fill(0.1) }] };
var { timingAudit: taAnchorVsSpectral } = buildTimingAuditForRoast({ intent: intentAnchored, spectralAnalysis: fakeSpectralSpecno2, trackName: "Anchor vs Spectral" });
var avsLine0 = taAnchorVsSpectral?.lines?.find((l) => l.line_index === 0);
check("priority: anchored line still wins over specno spectral", avsLine0?.source === "anchored", avsLine0);
var lyrics6 = lyrics + "\nExtra unanchored closer line here";
var intentAnchored6 = { lyrics: lyrics6, bpm: 140, genre: "Trap", timed_lyrics: [], delivery_anchors: anchors };
var { timingAudit: ta6 } = buildTimingAuditForRoast({ intent: intentAnchored6, spectralAnalysis: fakeSpectralSpecno2, trackName: "six" });
var line5 = ta6?.lines?.find((l) => l.line_index === 5);
check("priority: line after last anchor (extrapolated) still eligible for spectral override", line5?.source === "spectral" || line5?.source === "predicted", line5);
var blockAnchor = buildTimingAuditContextBlock(taAnchor);
check("context block tags [anchored]", blockAnchor.includes("[anchored]"), blockAnchor.slice(0, 400));
check("context block tags [interpolated]", blockAnchor.includes("[interpolated]"), blockAnchor.slice(0, 400));
check("context block ROLE explains anchored tier", blockAnchor.includes("source=anchored"));
check("context block ROLE explains interpolated tier", blockAnchor.includes("source=interpolated"));
console.log(`
TOTAL: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
var realSrt = `1
00:00:18,780 --> 00:00:20,494
Slowww it down, feel the rush

2
00:00:22,853 --> 00:00:26,927
Pursed my lips--you kept yours pressed

3
00:00:26,927 --> 00:00:31,000
Quiet bllissss.. felt the hush

4
00:00:31,000 --> 00:00:32,714
ray sing blood, annnecstatic pulse

5
00:00:33,670 --> 00:00:35,384
grind me down, smooth my shards`;
var realLyrics = `Slowww it down, feel the rush
Pursed my lips--you kept yours pressed
Quiet bllissss.. felt the hush
ray sing blood, annnecstatic pulse
grind me down, smooth my shards`;
var realParsed = parseLrcSrt(realSrt, realLyrics);
check("REAL SRT: parses all 5 entries (was 0 before fix)", realParsed.length === 5, realParsed.length);
check("REAL SRT: line 0 start_sec = 18.78 (was 0 before fix)", Math.abs((realParsed[0]?.start_sec ?? -1) - 18.78) < 0.01, realParsed[0]);
check("REAL SRT: line 0 end_sec = 20.494", Math.abs((realParsed[0]?.end_sec ?? -1) - 20.494) < 1e-3, realParsed[0]?.end_sec);
check("REAL SRT: line 4 start_sec = 33.67", Math.abs((realParsed[4]?.start_sec ?? -1) - 33.67) < 0.01, realParsed[4]?.start_sec);
check("REAL SRT: each line_index matches ordinal position", realParsed.every((e, i) => e.line_index === i), realParsed.map((e) => e.line_index));
console.log(`
TOTAL: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
