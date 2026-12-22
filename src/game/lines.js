// Everything the mountain says. It is very old, it is in no hurry, it pays what it owes, and it has
// been right about small people for a long time. Words in {braces} are filled in when it speaks.
export const LINES = {
  // The first meeting: after the tutorial's failure, or at the start of a first game without it.
  taught: [['That was quick.', 'I am the mountain. I was here before the valley was, and I have been right about it every time so far.', 'Try again, by all means. This time we will put something on it.']],
  intro: [['You are new here. I am the mountain.', 'Small people come to this valley. They stay for a bit and then they stop. I have watched it more often than you would think.', 'So I take bets. Do what you like down there. When you step out of the world, tell me who will still be here when you get back.']],
  'intro-land': ['This is a different valley. I am the same mountain.', 'I can see this one from here as well.', 'New valley. I got here first.'],

  // A new village, after others.
  'again-none': ['You again. Last time they did not see a second spring. I had barely looked up.'],
  'again-short': [
    'You again. Last time: {years} years. I have had snows that lasted longer.',
    '{years} years, last time. I have had an itch longer than that.',
    'More of them. The last lot managed {years} years. I hope you kept the houses.',
    'You are back. Last time was {years} years. I was in the middle of a thought.',
  ],
  'again-middling': [
    '{years} years, last time. I was getting used to the smoke.',
    'You again. {years} years. I had started to recognise some of them.',
    'Last time they lasted {years} years. It was almost a conversation.',
  ],
  'again-long': [
    '{years} years, last time. I knew some of their names.',
    'I still look down at that spot, you know. {years} years. Then you go and put new ones in it.',
    '{years} years. I would rather not talk about it.',
  ],

  // Waiting.
  idle: [
    'Take your time. I do.',
    'There is a beetle on my north side. It has been there since spring. It is a good beetle.',
    'They named a child after me once. It was a loud child.',
    'It will snow tomorrow. Up here, anyway.',
    'I counted the trees. Then somebody cut one down.',
    'You are allowed to leave, you know. That is how it works.',
    'Somebody down there is singing about me. The tune is wrong. The words are also wrong.',
    'I had a glacier for a while. It moved.',
    'One of them waved at me this morning. I have been thinking about it.',
    'You walk up and down a great deal.',
  ],

  // What he does while it watches. Each of these is said once in a run.
  'did-low': ['By the water. They always start by the water.'],
  'did-ridge': ['Up the hill already. Somebody has told you about the river.'],
  'did-store': ['A cupboard on a hill. That is very nearly clever.'],
  'did-seed': ['Do not eat the next one. It is a hard idea. Most of them never have it.'],
  'did-watch': ['Now they are staring at me. Thank you for that.'],
  'did-stone': ['Those are relatives of mine they are stacking.'],
  'did-fell': ['That took a hundred years to grow. I only mention it.'],
  'did-bridge': ['A bridge. The river will be pleased. It has not eaten since the last one.'],
  'did-wed': ['You are arranging weddings now. This is what comes of meddling.'],
  'did-teacher': ['One of them is going to do the talking. That has never gone wrong.'],
  'did-omen': ['I saw you leave something down there. I will not ask.'],
  'did-quiet': ['I felt that.', 'You put something under my chin. I felt it.'],
  'did-face': ['They have seen you now. Give it a century.'],
  'did-crops': ['Two things in the ground. In case one of them has a bad day.'],

  // The private offer.
  offer: ['A word.', 'You. Come here a moment.', 'Between the two of us.'],

  // Its three prices.
  price: ['I price the valley as I find it. What you do after that is your business.', 'These are my numbers. I looked once. I do not look twice.', 'Pick one. I am not going anywhere.'],
  'price-hopeless': ['I looked at a good many futures. I did not see anybody in them. Pick one, it is nearly free money.', 'There is nobody down there in any future I can see. I will give you a silly number.'],
  'price-none': ['They will be fine, as far as I can tell. I do not bet on fine.', 'Anything I would bet on, you would win. So, no.'],
  'price-borrowed': ['I have borrowed some. Do not ask who from.', 'There is a glacier that owed me a favour. We can go on.', 'These are still my numbers. The belief is somebody else’s.'],
  'price-worse': ['You have made it worse since I looked. I would like that noted.'],
  'price-better': ['You have been busy. I did not see that when I looked.'],
  thinking: ['I am thinking. It takes as long as it takes.', 'Give me a moment. There are a lot of futures and most of them are short.'],
  year: ['One year. I have had longer yawns.', 'A year is not a bet. A year is a pause.'],
  again: ['Fussy.', 'This one, then.', 'As you like. It is your belief.', 'I have others.'],
  'again-out': ['That is all I have for that one.'],

  // As he goes.
  'go-bet': ['Done.', 'Done. I will wait. I am good at it.', 'You are on.', 'Written down. I have a good place for writing things down.'],
  'go-all': ['All of it. They will be very quiet tonight.', 'Everything they have. I hope you told them.', 'All of it? They only just started believing it.'],
  'go-long-shot': ['At {pays} to 1. I do enjoy you.', '{pays} to 1. I would not take that bet, and I am the one offering it.'],
  'go-free': ['Nothing on it. You are just leaving, then.', 'No bet. I will watch anyway.'],
  'go-thousand': ['A thousand years. Wrap up warm.', 'A thousand. I will see you after lunch.'],

  // While the years go by. Short, and not often.
  'race-good': ['Hm.', 'I see.', 'That is new.', 'They were not supposed to do that.', 'Lucky.'],
  'race-bad': ['There it is.', 'As I said.', 'And that is the river.', 'I did mention it.'],
  'race-flood': ['There is the river.', 'The river is up. The river is always up, sooner or later.'],
  'race-end': ['There.', 'And that is everyone.', 'Yes. That is about when I thought.'],
  'race-omen': ['That was you.', 'I saw that. That was not weather.', 'Cheating is a strong word. I will think of another one.'],
  'race-quiet': ['You held my mouth shut. I did not know you could do that.'],
  'race-me': ['That one was me. It was not about the bet.', 'Excuse me.'],
  'race-slow': ['Slow down. This is the good part.'],

  // Back again.
  count: ['Count them.', 'Go on. Count.', 'Let us see, then.'],
  won: ['Fine. {prize}.', '{prize}. I pay what I owe.', 'I saw {k} futures in {of} like that one. You had to pick it.', 'Well. {prize} to you.'],
  'won-first': ['Luck.', 'That happens. Once.'],
  'won-streak': ['That is {streak} in a row. I am going to change the numbers.', '{streak}. I am looking at you differently now.'],
  'won-big': ['{pays} to 1. I would like to see your hands.', 'At {pays} to 1. I was not going to pay that, and now I am paying that.'],
  'purse-half': ['That is half of what I have. I was saving it.', 'I had twice as much as this when you turned up.'],
  'purse-low': ['I can see the bottom of the purse from here. I have never seen the bottom of it before.', 'There is not much left in here. There is some gravel.'],
  'purse-none': ['That was the last of it. Come and see me before you go anywhere.', 'It is empty. I have looked twice. We should talk, before you step out again.'],
  'won-full': ['They cannot believe any harder than that. I do not pay for people who are not here.', 'That is everybody you have. Get some more people and I will pay you some more.'],
  lost: ['Alive, yes. That was not the bet.', 'I will take that.', 'They are here. The thing you said is not here.'],
  'lost-count': ['{now}. You said {need}.', '{need}, you said. I make it {now}.', '{now}. I counted twice, out of kindness.'],
  'lost-close': ['{now}, and you needed {need}. I do not pay for close.', '{now} of {need}. It hurts more like that. I have noticed that about people.'],
  'free-alive': ['Still here. You could have had something on that.', 'They managed. You would have been paid for it.', 'Look at that. And nobody had a bet on.'],
  'year-alive': ['A year. Everyone is a year older. Riveting.', 'Did something happen? I blinked.'],

  // Nobody.
  dead: ['Nobody. I would say I am sorry, but I had something on it.', 'That is all of them, then.', 'Quiet, is it not. I quite like the quiet. For the first few centuries.'],
  'dead-free': ['Nobody. And nothing on it, either way. That is almost worse.'],
  'dead-hunger': ['It was the food. It is usually the food.', 'They ran out of dinner. It happens faster than you would think.'],
  'dead-flood': ['It was the river. I have told you about the river.'],
  'dead-eruption': ['I do not throw rocks to win bets. The rocks are just what I am like.', 'That was me. I would like you to know it was not personal.'],
  'dead-fear': ['They were not hungry. They had simply had enough of me, and the river, and all of it.', 'There was food in the store. They left anyway. I found that interesting.'],
  'dead-record': ['{years} years. That is your best. It is not a long time. But it is your best.', '{years} years. You have never got that far before. I noticed.'],

  // The statue.
  'idol-goat': ['They think you are a goat. I see it.'],
  'idol-heron': ['They have made you a heron. You stand about in the same way.'],
  'idol-jar': ['A jar. They have carved you as a jar.'],
  'idol-owl': ['An owl. I suppose you do turn up at odd hours.'],
  'idol-sheaf': ['They are praying to breakfast.'],
  'idol-fish': ['It is a fish. It is standing up. I have no notes.'],
  'idol-gran': ['They have carved somebody’s grandmother. She looks cross with you.'],
  'idol-bear': ['A bear. That is generous.'],
  'idol-mountain': ['At last. Somebody with taste.', 'They have carved me. It is a good likeness. The eyes are kind.'],
  'idol-heads': ['Two heads. One of them looks clever.'],
  'idol-prophet': ['That is not your nose.'],

  // The Long Bet.
  'long-owed': [['You have had everything I had. All I have left is a mountain.', 'So. One more. A thousand years. Somewhere in the middle of it I will do everything I can do, four summers running.', 'If anyone at all is left afterwards, I will go to sleep, and I will stay asleep.']],
  'long-hold': [['That is a very large house.', 'I have been thinking about it. I have never seen one last. So: one more bet. A thousand years, and in the middle of it I will do everything I can do, four summers running.', 'If anyone at all is left afterwards, I will go to sleep, and I will stay asleep.']],
  'long-go': [['Good.', 'Nothing personal.']],
  'long-first': ['Here it is.'],
  'long-last': ['That is all I have.'],
  'long-lost': [['It was close. I will tell people it was close.']],
  'long-won': [['...', 'Huh.', 'Keep them, then.']],

  // The title screen.
  title: ['Are you going to press something?', 'I can wait. Ask anybody.', 'You can also just look at me. That is free.'],
  'title-again': ['You again.', 'Back, are you.', 'I kept your place.'],
  daily: ['The same valley for everybody today. I have already had this conversation several times.'],
};
