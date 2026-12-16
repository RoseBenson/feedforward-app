// Word lists bundled with Feedforward (no network, no dictionary service): commonly misspelled words, missing apostrophes,
// connectives grouped by job, weak or vague words with stronger alternatives, and stop words. All written for this app.
// This is a prompt to look, not a full spellchecker: the teacher decides what is an error.

const pairs = (s) => Object.fromEntries(s.trim().split(/\s+/).map((p) => p.replace(/_/g, " ").split("=")));

// wrong=right, lower case. Typical errors in school writing (ages 7 to 16).
export const MISSPELLINGS = pairs(`
recieve=receive beleive=believe wierd=weird freind=friend freinds=friends seperate=separate definately=definitely definatly=definitely
definitly=definitely occured=occurred occurence=occurrence occuring=occurring untill=until tommorow=tomorrow tommorrow=tomorrow tomorow=tomorrow
neccessary=necessary necessery=necessary neccesary=necessary accomodate=accommodate accomodation=accommodation embarass=embarrass embarassed=embarrassed
embarassing=embarrassing existance=existence enviroment=environment enviromental=environmental goverment=government govenment=government
immediatly=immediately immediatley=immediately independant=independent interupt=interrupt knowlege=knowledge libary=library
lisence=licence maintainance=maintenance millenium=millennium neighbor=neighbour neighbours=neighbours noticable=noticeable occassion=occasion
occassionally=occasionally parliment=parliament persue=pursue posession=possession possesion=possession prefered=preferred privelege=privilege
pronounciation=pronunciation publically=publicly reccomend=recommend recomend=recommend refered=referred relevent=relevant religous=religious
remeber=remember rember=remember resistence=resistance responsability=responsibility restaraunt=restaurant rythm=rhythm
sargeant=sergeant succesful=successful successfull=successful sucessful=successful suprise=surprise supprise=surprise surprize=surprise
tendancy=tendency therefor=therefore threshhold=threshold tounge=tongue truely=truly unfortunatly=unfortunately unfortunatley=unfortunately
vaccum=vacuum vegtable=vegetable wether=whether wich=which writting=writing writen=written adress=address agressive=aggressive
aparent=apparent apparantly=apparently arguement=argument athiest=atheist basicly=basically begining=beginning beutiful=beautiful
beautifull=beautiful becuase=because becasue=because beacuse=because bcause=because bussiness=business buisness=business calender=calendar
camoflage=camouflage catagory=category cemetary=cemetery changable=changeable cheif=chief collegue=colleague comming=coming commited=committed
comparision=comparison compleatly=completely concious=conscious conscience=conscience contraversy=controversy copywrite=copyright
critisism=criticism critisize=criticise curiousity=curiosity decieve=deceive decison=decision desparate=desperate dissapear=disappear
dissapoint=disappoint dissapointed=disappointed disapear=disappear dilemna=dilemma drunkeness=drunkenness dumbell=dumbbell
embarras=embarrass equiptment=equipment excede=exceed excercise=exercise exagerate=exaggerate exellent=excellent excitment=excitement
experiance=experience familar=familiar finaly=finally flourescent=fluorescent foriegn=foreign forseeable=foreseeable fourty=forty
foward=forward fullfil=fulfil futher=further gaurd=guard gratefull=grateful greatfull=grateful grammer=grammar guage=gauge
happend=happened harrass=harass heighth=height heirarchy=hierarchy hieght=height humourous=humorous hygene=hygiene idenity=identity
ignorence=ignorance imediate=immediate incidently=incidentally incredable=incredible indispensible=indispensable inoculate=inoculate
intelligance=intelligence intresting=interesting interresting=interesting jewelery=jewellery judgement=judgement kernal=kernel
labratory=laboratory lenght=length liason=liaison lightening=lightning loose=loose mischievious=mischievous mispell=misspell
mysterous=mysterious naturaly=naturally nieghbour=neighbour nineth=ninth ocasion=occasion oppurtunity=opportunity oppertunity=opportunity
orignal=original outragous=outrageous pasttime=pastime peice=piece peices=pieces percieve=perceive perseverence=perseverance
personel=personnel playwrite=playwright plesant=pleasant politican=politician practicle=practical preceed=precede prejudise=prejudice
presance=presence probaly=probably proffesional=professional professer=professor promiss=promise pyjamas=pyjamas questionaire=questionnaire
realy=really realise=realise reccommend=recommend rediculous=ridiculous reluctent=reluctant repitition=repetition resturant=restaurant
reponsible=responsible rhyme=rhyme scedule=schedule science=science sieze=seize similiar=similar sincerly=sincerely skilfull=skilful
speach=speech strenght=strength stregnth=strength strengh=strength sucess=success sufficent=sufficient supercede=supersede temperture=temperature
temprature=temperature tomatoe=tomato tradgedy=tragedy transfered=transferred truthfull=truthful twelth=twelfth tyrany=tyranny
usualy=usually vacinate=vaccinate vengance=vengeance villan=villain visable=visible wellcome=welcome wensday=Wednesday wendsday=Wednesday
wich=which wiegh=weigh wierdly=weirdly wilfull=wilful yeild=yield yatch=yacht alot=a_lot infact=in_fact incase=in_case eachother=each_other aswell=as_well atleast=at_least
thier=their theyre=they're thats=that's whats=what's wheres=where's heres=here's lets=let's
dont=don't cant=can't wont=won't didnt=didn't doesnt=doesn't isnt=isn't wasnt=wasn't werent=weren't arent=aren't hasnt=hasn't havent=haven't
hadnt=hadn't shouldnt=shouldn't couldnt=couldn't wouldnt=wouldn't mustnt=mustn't im=I'm ive=I've ill=I'll id=I'd youre=you're youve=you've
theres=there's hes=he's shes=she's theyve=they've weve=we've
sed=said wos=was wiv=with becoz=because cos=because coz=because gonna=going_to wanna=want_to gotta=have_to kinda=kind_of sorta=sort_of
liek=like thier=their teh=the adn=and taht=that waht=what jsut=just
diffrent=different diferent=different difrent=different intrest=interest intrested=interested favourit=favourite favorite=favourite
colour=colour collour=colour importent=important inportant=important importint=important peple=people peaple=people pepole=people
people=people becuz=because wich=which whic=which thru=through thorough=thorough thoughts=thoughts thougt=thought thaught=thought
bought=bought brought=brought brang=brought tought=taught taugh=taught knoledge=knowledge knowlegde=knowledge
excited=excited exited=excited exciteing=exciting writeing=writing makeing=making takeing=taking haveing=having comeing=coming
useing=using livng=living leving=leaving geting=getting runing=running swiming=swimming stoping=stopping planing=planning
sucessfully=successfully probly=probably probbably=probably realy=really reallly=really verry=very vary=vary
accross=across adress=address agian=again agin=again allready=already allways=always almost=almost alway=always
anwser=answer anser=answer aroud=around arguements=arguments awsome=awesome bacause=because beause=because beleif=belief
bicycel=bicycle bretheren=brethren brithday=birthday buisy=busy bye=bye carefull=careful catched=caught cloths=clothes
comitted=committed completly=completely conclution=conclusion consistant=consistent convience=convenience convinient=convenient
dangerus=dangerous daugther=daughter dependant=dependent describtion=description desicion=decision diffrence=difference
discription=description disasterous=disastrous eigth=eighth enought=enough enuff=enough everybodys=everybody's evidance=evidence
extreamly=extremely fasinating=fascinating febuary=February finnish=finish firend=friend fouth=fourth garantee=guarantee
generaly=generally gonna=going_to harbour=harbour heros=heroes histroy=history holliday=holiday homwork=homework
hopfully=hopefully imaginery=imaginary improtant=important influance=influence inteligent=intelligent jouney=journey
juice=juice knive=knife lazyness=laziness luckly=luckily medicin=medicine mesage=message minuite=minute mom=mum
mountian=mountain muscel=muscle nessecary=necessary nither=neither ofcourse=of_course oppinion=opinion oposite=opposite
ordinery=ordinary otherwize=otherwise paragraf=paragraph persuade=persuade persude=persuade planet=planet poluted=polluted
pollushun=pollution pollition=pollution popullar=popular possibley=possibly powerfull=powerful practise=practise preasure=pressure
presant=present principle=principle problum=problem promblem=problem prooved=proved quater=quarter qiuet=quiet quize=quiz
reasearch=research reson=reason rigth=right rubish=rubbish sandwhich=sandwich scool=school secrete=secret shedule=schedule
shoping=shopping similer=similar simpel=simple sinse=since situaton=situation somthing=something sometimes=sometimes
sucsess=success sudenly=suddenly suddently=suddenly sugest=suggest suposed=supposed sure=sure tecnology=technology
terible=terrible terrable=terrible thankyou=thank_you therfore=therefore tihnk=think togther=together toghether=together
tradtion=tradition trubble=trouble truble=trouble unitl=until unusal=unusual vegatable=vegetable viewpoint=viewpoint
wana=want_to wether=whether whith=with wihtout=without woman=woman wonderfull=wonderful wouldnt=wouldn't writter=writer
yesturday=yesterday yoru=your
`);
// entries that are really correct words (kept in the source list above only as harmless self-maps) must never be flagged
for (const k of Object.keys(MISSPELLINGS)) if (MISSPELLINGS[k] === k || k.toLowerCase() === MISSPELLINGS[k].toLowerCase()) delete MISSPELLINGS[k];
for (const k of ["ill", "id", "lets", "cos", "mom", "wether", "loose", "alright"]) delete MISSPELLINGS[k]; // valid words in other senses: left to context rules or ignored
// American spellings are not wrong, only different: offered as a separate, gentler prompt
export const US_SPELLINGS = pairs(`neighbor=neighbour favorite=favourite color=colour colors=colours center=centre theater=theatre defense=defence organize=organise organized=organised realize=realise realized=realised recognize=recognise apologize=apologise behavior=behaviour honor=honour humor=humour labor=labour flavor=flavour harbor=harbour analyze=analyse criticize=criticise emphasize=emphasise`);

// Connectives and discourse markers grouped by what they do. Longest phrases are matched first.
export const CONNECTIVES = {
  addition: ["also", "and", "as well as", "in addition", "additionally", "furthermore", "moreover", "besides", "what is more", "not only", "too", "another"],
  contrast: ["but", "however", "although", "though", "whereas", "while", "on the other hand", "nevertheless", "nonetheless", "despite", "in spite of", "yet", "unlike", "even so", "on the contrary", "conversely", "alternatively"],
  cause: ["because", "since", "as a result", "therefore", "so", "consequently", "due to", "this means", "which means", "thus", "for this reason", "owing to", "hence", "leads to", "this is why", "as a consequence"],
  sequence: ["first", "firstly", "second", "secondly", "third", "thirdly", "next", "then", "finally", "lastly", "after", "afterwards", "before", "meanwhile", "eventually", "at first", "to begin with", "later", "suddenly", "soon"],
  example: ["for example", "for instance", "such as", "in particular", "namely", "to illustrate", "like", "including", "this is shown by", "as shown"],
  emphasis: ["clearly", "obviously", "undoubtedly", "above all", "surely", "certainly", "indeed", "in fact", "of course", "without doubt", "most importantly", "crucially", "significantly"],
  condition: ["if", "unless", "otherwise", "provided that", "as long as", "even if", "in case", "supposing"],
  conclusion: ["in conclusion", "to conclude", "to sum up", "overall", "in summary", "all in all", "ultimately", "in short", "for these reasons", "taking everything into account"],
};
export const CONNECTIVE_LABEL = { addition: "Adding", contrast: "Contrasting", cause: "Cause and effect", sequence: "Sequencing", example: "Giving examples", emphasis: "Emphasising", condition: "Conditions", conclusion: "Concluding" };
// words so common they say little about reasoning: counted, but not used to judge a text on their own
export const WEAK_CONNECTIVES = new Set(["and", "but", "so", "then", "like", "too", "also", "while", "since", "after", "before", "first", "next", "if", "another", "yet", "as"]);

// vague or overworked words with livelier choices (prompts to look, not corrections)
export const WEAK_WORDS = {
  nice: ["pleasant", "welcoming", "kind", "charming"], good: ["effective", "valuable", "beneficial", "impressive"], bad: ["harmful", "damaging", "poor", "unpleasant"],
  big: ["substantial", "enormous", "significant", "vast"], thing: ["issue", "feature", "factor", "item"], things: ["issues", "features", "factors", "ideas"], stuff: ["belongings", "materials", "equipment"],
  got: ["received", "gained", "obtained", "became"], get: ["receive", "gain", "obtain", "become"], said: ["explained", "replied", "declared", "murmured"], very: ["extremely", "highly", "deeply", "remarkably"],
  really: ["genuinely", "truly", "particularly", "especially"], lots: ["many", "plenty", "a great number"], happy: ["delighted", "content", "thrilled", "cheerful"], sad: ["miserable", "downhearted", "dejected", "glum"],
  walked: ["strolled", "marched", "trudged", "wandered"], went: ["travelled", "headed", "rushed", "set off"], looked: ["glanced", "stared", "peered", "gazed"], important: ["vital", "essential", "crucial", "significant"],
  "a lot": ["many", "plenty of", "a great deal of"], amazing: ["remarkable", "extraordinary", "astonishing"], interesting: ["intriguing", "absorbing", "thought-provoking"], horrible: ["dreadful", "appalling", "dismal"],
};
export const STOP = new Set("a about above after again against all am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves will just also get got one would like make made can may might must much many".split(" "));
export const SUBORDINATORS = new Set("when if although because as while after before since whereas though unless until once whenever wherever whether so that which who whose".split(" "));
