import { SPOTLE_MOVIES } from './spotleMovies';

const RAW_IMPOSTOR_PUZZLES = [
  {
    id: 'imp_interstellar',
    title: 'Interstellar',
    year: 2014,
    director: 'Christopher Nolan',
    tagline: 'Mankind was born on Earth. It was never meant to die here.',
    actors: [
      { name: 'Matthew McConaughey', inMovie: true, roleType: 'Lead', role: 'Cooper' },
      { name: 'Anne Hathaway', inMovie: true, roleType: 'Lead', role: 'Amelia Brand' },
      { name: 'Jessica Chastain', inMovie: true, roleType: 'Lead', role: 'Murph' },
      { name: 'Michael Caine', inMovie: true, roleType: 'Supporting', role: 'Professor Brand' },
      { name: 'Matt Damon', inMovie: true, roleType: 'Cameo', role: 'Dr. Mann' },
      { name: 'Timothée Chalamet', inMovie: true, roleType: 'Supporting', role: 'Young Tom' },
      { name: 'Casey Affleck', inMovie: true, roleType: 'Supporting', role: 'Adult Tom' },
      { name: 'Cillian Murphy', inMovie: false, roleType: 'Imposter', role: 'Not in Interstellar (Inception / Oppenheimer)' },
      { name: 'Tom Hardy', inMovie: false, roleType: 'Imposter', role: 'Not in Interstellar (Inception / Dunkirk)' },
      { name: 'Emily Blunt', inMovie: false, roleType: 'Imposter', role: 'Not in Interstellar (Oppenheimer)' }
    ]
  },
  {
    id: 'imp_inception',
    title: 'Inception',
    year: 2010,
    director: 'Christopher Nolan',
    tagline: 'Your mind is the scene of the crime.',
    actors: [
      { name: 'Leonardo DiCaprio', inMovie: true, roleType: 'Lead', role: 'Dom Cobb' },
      { name: 'Joseph Gordon-Levitt', inMovie: true, roleType: 'Lead', role: 'Arthur' },
      { name: 'Elliot Page', inMovie: true, roleType: 'Lead', role: 'Ariadne' },
      { name: 'Tom Hardy', inMovie: true, roleType: 'Supporting', role: 'Eames' },
      { name: 'Cillian Murphy', inMovie: true, roleType: 'Supporting', role: 'Robert Fischer' },
      { name: 'Marion Cotillard', inMovie: true, roleType: 'Supporting', role: 'Mal' },
      { name: 'Ken Watanabe', inMovie: true, roleType: 'Supporting', role: 'Saito' },
      { name: 'Michael Caine', inMovie: true, roleType: 'Cameo', role: 'Miles' },
      { name: 'Christian Bale', inMovie: false, roleType: 'Imposter', role: 'Not in Inception (The Dark Knight / The Prestige)' },
      { name: 'Guy Pearce', inMovie: false, roleType: 'Imposter', role: 'Not in Inception (Memento)' }
    ]
  },
  {
    id: 'imp_oppenheimer',
    title: 'Oppenheimer',
    year: 2023,
    director: 'Christopher Nolan',
    tagline: 'The world forever changes.',
    actors: [
      { name: 'Cillian Murphy', inMovie: true, roleType: 'Lead', role: 'J. Robert Oppenheimer' },
      { name: 'Emily Blunt', inMovie: true, roleType: 'Lead', role: 'Kitty Oppenheimer' },
      { name: 'Matt Damon', inMovie: true, roleType: 'Supporting', role: 'Leslie Groves' },
      { name: 'Robert Downey Jr.', inMovie: true, roleType: 'Lead', role: 'Lewis Strauss' },
      { name: 'Florence Pugh', inMovie: true, roleType: 'Supporting', role: 'Jean Tatlock' },
      { name: 'Josh Hartnett', inMovie: true, roleType: 'Supporting', role: 'Ernest Lawrence' },
      { name: 'Rami Malek', inMovie: true, roleType: 'Cameo', role: 'David Hill' },
      { name: 'Kenneth Branagh', inMovie: true, roleType: 'Cameo', role: 'Niels Bohr' },
      { name: 'Gary Oldman', inMovie: true, roleType: 'Cameo', role: 'Harry S. Truman' },
      { name: 'Casey Affleck', inMovie: true, roleType: 'Cameo', role: 'Boris Pash' }
    ]
  },
  {
    id: 'imp_dark_knight',
    title: 'The Dark Knight',
    year: 2008,
    director: 'Christopher Nolan',
    tagline: 'Why so serious?',
    actors: [
      { name: 'Christian Bale', inMovie: true, roleType: 'Lead', role: 'Bruce Wayne' },
      { name: 'Heath Ledger', inMovie: true, roleType: 'Lead', role: 'The Joker' },
      { name: 'Aaron Eckhart', inMovie: true, roleType: 'Lead', role: 'Harvey Dent' },
      { name: 'Maggie Gyllenhaal', inMovie: true, roleType: 'Supporting', role: 'Rachel Dawes' },
      { name: 'Gary Oldman', inMovie: true, roleType: 'Supporting', role: 'Jim Gordon' },
      { name: 'Morgan Freeman', inMovie: true, roleType: 'Supporting', role: 'Lucius Fox' },
      { name: 'Cillian Murphy', inMovie: true, roleType: 'Cameo', role: 'Scarecrow' },
      { name: 'Eric Roberts', inMovie: true, roleType: 'Supporting', role: 'Sal Maroni' },
      { name: 'Katie Holmes', inMovie: false, roleType: 'Imposter', role: 'Only in Batman Begins (2005)' },
      { name: 'Liam Neeson', inMovie: false, roleType: 'Imposter', role: 'Not in The Dark Knight (Batman Begins & Rises)' }
    ]
  },
  {
    id: 'imp_tropic_thunder',
    title: 'Tropic Thunder',
    year: 2008,
    director: 'Ben Stiller',
    tagline: 'The movie they think they are making... isn’t a movie anymore.',
    actors: [
      { name: 'Ben Stiller', inMovie: true, roleType: 'Lead', role: 'Tugg Speedman' },
      { name: 'Jack Black', inMovie: true, roleType: 'Lead', role: 'Jeff Portnoy' },
      { name: 'Robert Downey Jr.', inMovie: true, roleType: 'Lead', role: 'Kirk Lazarus' },
      { name: 'Tom Cruise', inMovie: true, roleType: 'Cameo', role: 'Les Grossman' },
      { name: 'Matthew McConaughey', inMovie: true, roleType: 'Supporting', role: 'Rick Peck' },
      { name: 'Nick Nolte', inMovie: true, roleType: 'Supporting', role: 'Four Leaf Tayback' },
      { name: 'Bill Hader', inMovie: true, roleType: 'Supporting', role: 'Rob Slolom' },
      { name: 'Danny McBride', inMovie: true, roleType: 'Supporting', role: 'Cody' },
      { name: 'Will Ferrell', inMovie: false, roleType: 'Imposter', role: 'Not in Tropic Thunder' },
      { name: 'Owen Wilson', inMovie: false, roleType: 'Imposter', role: 'Not in Tropic Thunder (Zoolander)' }
    ]
  },
  {
    id: 'imp_deadpool_2',
    title: 'Deadpool 2',
    year: 2018,
    director: 'David Leitch',
    tagline: 'Prepare for the Second Coming.',
    actors: [
      { name: 'Ryan Reynolds', inMovie: true, roleType: 'Lead', role: 'Wade Wilson' },
      { name: 'Josh Brolin', inMovie: true, roleType: 'Lead', role: 'Cable' },
      { name: 'Morena Baccarin', inMovie: true, roleType: 'Supporting', role: 'Vanessa' },
      { name: 'Zazie Beetz', inMovie: true, roleType: 'Supporting', role: 'Domino' },
      { name: 'Brad Pitt', inMovie: true, roleType: 'Cameo', role: 'Vanisher' },
      { name: 'Matt Damon', inMovie: true, roleType: 'Cameo', role: 'Redneck #1' },
      { name: 'Alan Tudyk', inMovie: true, roleType: 'Cameo', role: 'Redneck #2' },
      { name: 'Bill Skarsgård', inMovie: true, roleType: 'Cameo', role: 'Zeitgeist' },
      { name: 'Hugh Jackman', inMovie: false, roleType: 'Imposter', role: 'Not in Deadpool 2 (Deadpool & Wolverine)' },
      { name: 'Chris Evans', inMovie: false, roleType: 'Imposter', role: 'Not in Deadpool 2 (Deadpool & Wolverine)' }
    ]
  },
  {
    id: 'imp_pulp_fiction',
    title: 'Pulp Fiction',
    year: 1994,
    director: 'Quentin Tarantino',
    tagline: 'Just because you are a character doesn’t mean you have character.',
    actors: [
      { name: 'John Travolta', inMovie: true, roleType: 'Lead', role: 'Vincent Vega' },
      { name: 'Samuel L. Jackson', inMovie: true, roleType: 'Lead', role: 'Jules Winnfield' },
      { name: 'Uma Thurman', inMovie: true, roleType: 'Lead', role: 'Mia Wallace' },
      { name: 'Bruce Willis', inMovie: true, roleType: 'Lead', role: 'Butch Coolidge' },
      { name: 'Harvey Keitel', inMovie: true, roleType: 'Supporting', role: 'Winston Wolfe' },
      { name: 'Tim Roth', inMovie: true, roleType: 'Supporting', role: 'Pumpkin' },
      { name: 'Christopher Walken', inMovie: true, roleType: 'Cameo', role: 'Captain Koons' },
      { name: 'Steve Buscemi', inMovie: true, roleType: 'Cameo', role: 'Buddy Holly Waiter' },
      { name: 'Michael Madsen', inMovie: false, roleType: 'Imposter', role: 'Not in Pulp Fiction (Reservoir Dogs / Kill Bill)' },
      { name: 'Christoph Waltz', inMovie: false, roleType: 'Imposter', role: 'Not in Pulp Fiction (Inglourious Basterds)' }
    ]
  },
  {
    id: 'imp_knives_out',
    title: 'Knives Out',
    year: 2019,
    director: 'Rian Johnson',
    tagline: 'Hell, any of them could have done it.',
    actors: [
      { name: 'Daniel Craig', inMovie: true, roleType: 'Lead', role: 'Benoit Blanc' },
      { name: 'Ana de Armas', inMovie: true, roleType: 'Lead', role: 'Marta Cabrera' },
      { name: 'Chris Evans', inMovie: true, roleType: 'Lead', role: 'Ransom Drysdale' },
      { name: 'Jamie Lee Curtis', inMovie: true, roleType: 'Supporting', role: 'Linda Drysdale' },
      { name: 'Michael Shannon', inMovie: true, roleType: 'Supporting', role: 'Walt Thrombey' },
      { name: 'Toni Collette', inMovie: true, roleType: 'Supporting', role: 'Joni Thrombey' },
      { name: 'LaKeith Stanfield', inMovie: true, roleType: 'Supporting', role: 'Lt. Elliott' },
      { name: 'Christopher Plummer', inMovie: true, roleType: 'Supporting', role: 'Harlan Thrombey' },
      { name: 'Edward Norton', inMovie: false, roleType: 'Imposter', role: 'Only in Glass Onion (2022)' },
      { name: 'Dave Bautista', inMovie: false, roleType: 'Imposter', role: 'Only in Glass Onion (2022)' }
    ]
  },
  {
    id: 'imp_dune',
    title: 'Dune',
    year: 2021,
    director: 'Denis Villeneuve',
    tagline: 'Beyond fear, destiny awaits.',
    actors: [
      { name: 'Timothée Chalamet', inMovie: true, roleType: 'Lead', role: 'Paul Atreides' },
      { name: 'Rebecca Ferguson', inMovie: true, roleType: 'Lead', role: 'Lady Jessica' },
      { name: 'Oscar Isaac', inMovie: true, roleType: 'Lead', role: 'Duke Leto' },
      { name: 'Zendaya', inMovie: true, roleType: 'Supporting', role: 'Chani' },
      { name: 'Jason Momoa', inMovie: true, roleType: 'Supporting', role: 'Duncan Idaho' },
      { name: 'Josh Brolin', inMovie: true, roleType: 'Supporting', role: 'Gurney Halleck' },
      { name: 'Javier Bardem', inMovie: true, roleType: 'Supporting', role: 'Stilgar' },
      { name: 'Dave Bautista', inMovie: true, roleType: 'Supporting', role: 'Rabban Harkonnen' },
      { name: 'Austin Butler', inMovie: false, roleType: 'Imposter', role: 'Only in Dune: Part Two (2024)' },
      { name: 'Florence Pugh', inMovie: false, roleType: 'Imposter', role: 'Only in Dune: Part Two (2024)' }
    ]
  },
  {
    id: 'imp_endgame',
    title: 'Avengers: Endgame',
    year: 2019,
    director: 'Anthony Russo, Joe Russo',
    tagline: 'Avenge the fallen.',
    actors: [
      { name: 'Robert Downey Jr.', inMovie: true, roleType: 'Lead', role: 'Tony Stark' },
      { name: 'Chris Evans', inMovie: true, roleType: 'Lead', role: 'Steve Rogers' },
      { name: 'Scarlett Johansson', inMovie: true, roleType: 'Lead', role: 'Natasha Romanoff' },
      { name: 'Chris Hemsworth', inMovie: true, roleType: 'Lead', role: 'Thor' },
      { name: 'Mark Ruffalo', inMovie: true, roleType: 'Lead', role: 'Bruce Banner' },
      { name: 'Paul Rudd', inMovie: true, roleType: 'Supporting', role: 'Scott Lang' },
      { name: 'Natalie Portman', inMovie: true, roleType: 'Cameo', role: 'Jane Foster' },
      { name: 'Tilda Swinton', inMovie: true, roleType: 'Cameo', role: 'The Ancient One' },
      { name: 'Ken Jeong', inMovie: true, roleType: 'Cameo', role: 'Storage Guard' },
      { name: 'Taika Waititi', inMovie: true, roleType: 'Cameo', role: 'Korg' }
    ]
  },
  {
    id: 'imp_wolf_of_wall_street',
    title: 'The Wolf of Wall Street',
    year: 2013,
    director: 'Martin Scorsese',
    tagline: 'Earn. Spend. Party.',
    actors: [
      { name: 'Leonardo DiCaprio', inMovie: true, roleType: 'Lead', role: 'Jordan Belfort' },
      { name: 'Jonah Hill', inMovie: true, roleType: 'Lead', role: 'Donnie Azoff' },
      { name: 'Margot Robbie', inMovie: true, roleType: 'Lead', role: 'Naomi Lapaglia' },
      { name: 'Matthew McConaughey', inMovie: true, roleType: 'Cameo', role: 'Mark Hanna' },
      { name: 'Kyle Chandler', inMovie: true, roleType: 'Supporting', role: 'Agent Patrick Denham' },
      { name: 'Rob Reiner', inMovie: true, roleType: 'Supporting', role: 'Max Belfort' },
      { name: 'Jon Bernthal', inMovie: true, roleType: 'Supporting', role: 'Brad Bodnick' },
      { name: 'Jon Favreau', inMovie: true, roleType: 'Cameo', role: 'Manny Riskin' },
      { name: 'Robert De Niro', inMovie: false, roleType: 'Imposter', role: 'Not in The Wolf of Wall Street' },
      { name: 'Brad Pitt', inMovie: false, roleType: 'Imposter', role: 'Not in The Wolf of Wall Street' }
    ]
  },
  {
    id: 'imp_departed',
    title: 'The Departed',
    year: 2006,
    director: 'Martin Scorsese',
    tagline: 'Lies. Betrayal. Sacrifice. How far will you take it?',
    actors: [
      { name: 'Leonardo DiCaprio', inMovie: true, roleType: 'Lead', role: 'Billy Costigan' },
      { name: 'Matt Damon', inMovie: true, roleType: 'Lead', role: 'Colin Sullivan' },
      { name: 'Jack Nicholson', inMovie: true, roleType: 'Lead', role: 'Frank Costello' },
      { name: 'Mark Wahlberg', inMovie: true, roleType: 'Supporting', role: 'Dignam' },
      { name: 'Martin Sheen', inMovie: true, roleType: 'Supporting', role: 'Queenan' },
      { name: 'Vera Farmiga', inMovie: true, roleType: 'Supporting', role: 'Madolyn' },
      { name: 'Alec Baldwin', inMovie: true, roleType: 'Supporting', role: 'Ellerby' },
      { name: 'Ray Winstone', inMovie: true, roleType: 'Supporting', role: 'Mr. French' },
      { name: 'Ben Affleck', inMovie: false, roleType: 'Imposter', role: 'Not in The Departed (The Town / Good Will Hunting)' },
      { name: 'Al Pacino', inMovie: false, roleType: 'Imposter', role: 'Not in The Departed (The Irishman / Heat)' }
    ]
  },
  {
    id: 'imp_hollywood',
    title: 'Once Upon a Time in Hollywood',
    year: 2019,
    director: 'Quentin Tarantino',
    tagline: 'In this town, it can all change... like that.',
    actors: [
      { name: 'Leonardo DiCaprio', inMovie: true, roleType: 'Lead', role: 'Rick Dalton' },
      { name: 'Brad Pitt', inMovie: true, roleType: 'Lead', role: 'Cliff Booth' },
      { name: 'Margot Robbie', inMovie: true, roleType: 'Lead', role: 'Sharon Tate' },
      { name: 'Al Pacino', inMovie: true, roleType: 'Supporting', role: 'Marvin Schwarz' },
      { name: 'Kurt Russell', inMovie: true, roleType: 'Supporting', role: 'Randy' },
      { name: 'Austin Butler', inMovie: true, roleType: 'Cameo', role: 'Tex Watson' },
      { name: 'Maya Hawke', inMovie: true, roleType: 'Cameo', role: 'Flowerchild' },
      { name: 'Sydney Sweeney', inMovie: true, roleType: 'Cameo', role: 'Snake' },
      { name: 'Samuel L. Jackson', inMovie: false, roleType: 'Imposter', role: 'Rare Tarantino film without Samuel L. Jackson' },
      { name: 'Christoph Waltz', inMovie: false, roleType: 'Imposter', role: 'Not in Once Upon a Time in Hollywood' }
    ]
  },
  {
    id: 'imp_catch_me',
    title: 'Catch Me If You Can',
    year: 2002,
    director: 'Steven Spielberg',
    tagline: 'The true story of a real fake.',
    actors: [
      { name: 'Leonardo DiCaprio', inMovie: true, roleType: 'Lead', role: 'Frank Abagnale Jr.' },
      { name: 'Tom Hanks', inMovie: true, roleType: 'Lead', role: 'Carl Hanratty' },
      { name: 'Christopher Walken', inMovie: true, roleType: 'Supporting', role: 'Frank Abagnale Sr.' },
      { name: 'Martin Sheen', inMovie: true, roleType: 'Supporting', role: 'Roger Strong' },
      { name: 'Amy Adams', inMovie: true, roleType: 'Supporting', role: 'Brenda Strong' },
      { name: 'Nathalie Baye', inMovie: true, roleType: 'Supporting', role: 'Paula Abagnale' },
      { name: 'Jennifer Garner', inMovie: true, roleType: 'Cameo', role: 'Cheryl Ann' },
      { name: 'Elizabeth Banks', inMovie: true, roleType: 'Cameo', role: 'Lucy Forrest' },
      { name: 'Matt Damon', inMovie: false, roleType: 'Imposter', role: 'Not in Catch Me If You Can' },
      { name: 'Jude Law', inMovie: false, roleType: 'Imposter', role: 'Not in Catch Me If You Can (A.I. / The Talented Mr. Ripley)' }
    ]
  },
  {
    id: 'imp_fight_club',
    title: 'Fight Club',
    year: 1999,
    director: 'David Fincher',
    tagline: 'Mischief. Mayhem. Soap.',
    actors: [
      { name: 'Brad Pitt', inMovie: true, roleType: 'Lead', role: 'Tyler Durden' },
      { name: 'Edward Norton', inMovie: true, roleType: 'Lead', role: 'The Narrator' },
      { name: 'Helena Bonham Carter', inMovie: true, roleType: 'Lead', role: 'Marla Singer' },
      { name: 'Jared Leto', inMovie: true, roleType: 'Cameo', role: 'Angel Face' },
      { name: 'Holt McCallany', inMovie: true, roleType: 'Supporting', role: 'The Mechanic' },
      { name: 'Eion Bailey', inMovie: true, roleType: 'Supporting', role: 'Ricky' },
      { name: 'Bob Stephenson', inMovie: true, roleType: 'Cameo', role: 'Airport Security' },
      { name: 'Christian Bale', inMovie: false, roleType: 'Imposter', role: 'Not in Fight Club (American Psycho)' },
      { name: 'Kevin Spacey', inMovie: false, roleType: 'Imposter', role: 'Not in Fight Club (Se7en)' },
      { name: 'Morgan Freeman', inMovie: false, roleType: 'Imposter', role: 'Not in Fight Club (Se7en)' }
    ]
  },
  {
    id: 'imp_grand_budapest',
    title: 'The Grand Budapest Hotel',
    year: 2014,
    director: 'Wes Anderson',
    tagline: 'A perfect holiday without leaving home.',
    actors: [
      { name: 'Ralph Fiennes', inMovie: true, roleType: 'Lead', role: 'Monsieur Gustave' },
      { name: 'Tony Revolori', inMovie: true, roleType: 'Lead', role: 'Zero Moustafa' },
      { name: 'Saoirse Ronan', inMovie: true, roleType: 'Supporting', role: 'Agatha' },
      { name: 'Adrien Brody', inMovie: true, roleType: 'Supporting', role: 'Dmitri' },
      { name: 'Willem Dafoe', inMovie: true, roleType: 'Supporting', role: 'J.G. Jopling' },
      { name: 'Edward Norton', inMovie: true, roleType: 'Supporting', role: 'Henckels' },
      { name: 'Jude Law', inMovie: true, roleType: 'Supporting', role: 'Young Writer' },
      { name: 'Bill Murray', inMovie: true, roleType: 'Cameo', role: 'M. Ivan' },
      { name: 'Owen Wilson', inMovie: true, roleType: 'Cameo', role: 'M. Chuck' },
      { name: 'Gene Hackman', inMovie: false, roleType: 'Imposter', role: 'Not in The Grand Budapest Hotel (The Royal Tenenbaums)' }
    ]
  },
  {
    id: 'imp_basterds',
    title: 'Inglourious Basterds',
    year: 2009,
    director: 'Quentin Tarantino',
    tagline: 'Once upon a time in Nazi occupied France...',
    actors: [
      { name: 'Brad Pitt', inMovie: true, roleType: 'Lead', role: 'Lt. Aldo Raine' },
      { name: 'Christoph Waltz', inMovie: true, roleType: 'Lead', role: 'Col. Hans Landa' },
      { name: 'Mélanie Laurent', inMovie: true, roleType: 'Lead', role: 'Shosanna Dreyfus' },
      { name: 'Michael Fassbender', inMovie: true, roleType: 'Supporting', role: 'Lt. Archie Hicox' },
      { name: 'Diane Kruger', inMovie: true, roleType: 'Supporting', role: 'Bridget von Hammersmark' },
      { name: 'Eli Roth', inMovie: true, roleType: 'Supporting', role: 'Sgt. Donny Donowitz' },
      { name: 'Daniel Brühl', inMovie: true, roleType: 'Supporting', role: 'Fredrick Zoller' },
      { name: 'Mike Myers', inMovie: true, roleType: 'Cameo', role: 'Gen. Ed Fenech' },
      { name: 'Leonardo DiCaprio', inMovie: false, roleType: 'Imposter', role: 'Passed on Hans Landa (Django Unchained)' },
      { name: 'Adam Sandler', inMovie: false, roleType: 'Imposter', role: 'Originally eyed for Donny Donowitz, did not appear' }
    ]
  },
  {
    id: 'imp_gladiator',
    title: 'Gladiator',
    year: 2000,
    director: 'Ridley Scott',
    tagline: 'What we do in life echoes in eternity.',
    actors: [
      { name: 'Russell Crowe', inMovie: true, roleType: 'Lead', role: 'Maximus' },
      { name: 'Joaquin Phoenix', inMovie: true, roleType: 'Lead', role: 'Commodus' },
      { name: 'Connie Nielsen', inMovie: true, roleType: 'Lead', role: 'Lucilla' },
      { name: 'Oliver Reed', inMovie: true, roleType: 'Supporting', role: 'Proximo' },
      { name: 'Richard Harris', inMovie: true, roleType: 'Supporting', role: 'Marcus Aurelius' },
      { name: 'Derek Jacobi', inMovie: true, roleType: 'Supporting', role: 'Gracchus' },
      { name: 'Djimon Hounsou', inMovie: true, roleType: 'Supporting', role: 'Juba' },
      { name: 'Tommy Flanagan', inMovie: true, roleType: 'Cameo', role: 'Cicero' },
      { name: 'Pedro Pascal', inMovie: false, roleType: 'Imposter', role: 'Only in Gladiator II (2024)' },
      { name: 'Paul Mescal', inMovie: false, roleType: 'Imposter', role: 'Only in Gladiator II (2024)' }
    ]
  },
  {
    id: 'imp_matrix',
    title: 'The Matrix',
    year: 1999,
    director: 'Lana Wachowski, Lilly Wachowski',
    tagline: 'Welcome to the Real World.',
    actors: [
      { name: 'Keanu Reeves', inMovie: true, roleType: 'Lead', role: 'Neo' },
      { name: 'Laurence Fishburne', inMovie: true, roleType: 'Lead', role: 'Morpheus' },
      { name: 'Carrie-Anne Moss', inMovie: true, roleType: 'Lead', role: 'Trinity' },
      { name: 'Hugo Weaving', inMovie: true, roleType: 'Lead', role: 'Agent Smith' },
      { name: 'Joe Pantoliano', inMovie: true, roleType: 'Supporting', role: 'Cypher' },
      { name: 'Marcus Chong', inMovie: true, roleType: 'Supporting', role: 'Tank' },
      { name: 'Gloria Foster', inMovie: true, roleType: 'Supporting', role: 'The Oracle' },
      { name: 'Will Smith', inMovie: false, roleType: 'Imposter', role: 'Turned down Neo for Wild Wild West' },
      { name: 'Monica Bellucci', inMovie: false, roleType: 'Imposter', role: 'Only joined in The Matrix Reloaded (2003)' },
      { name: 'Jada Pinkett Smith', inMovie: false, roleType: 'Imposter', role: 'Only joined in The Matrix Reloaded (2003)' }
    ]
  },
  {
    id: 'imp_parasite',
    title: 'Parasite',
    year: 2019,
    director: 'Bong Joon-ho',
    tagline: 'Act like you own the place.',
    actors: [
      { name: 'Song Kang-ho', inMovie: true, roleType: 'Lead', role: 'Ki-taek' },
      { name: 'Lee Sun-kyun', inMovie: true, roleType: 'Lead', role: 'Dong-ik' },
      { name: 'Cho Yeo-jeong', inMovie: true, roleType: 'Lead', role: 'Yeon-kyo' },
      { name: 'Choi Woo-shik', inMovie: true, roleType: 'Lead', role: 'Ki-woo' },
      { name: 'Park So-dam', inMovie: true, roleType: 'Lead', role: 'Ki-jung' },
      { name: 'Jang Hye-jin', inMovie: true, roleType: 'Supporting', role: 'Chung-sook' },
      { name: 'Lee Jung-eun', inMovie: true, roleType: 'Supporting', role: 'Moon-gwang' },
      { name: 'Park Seo-joon', inMovie: true, roleType: 'Cameo', role: 'Min-hyuk' },
      { name: 'Lee Jung-jae', inMovie: false, roleType: 'Imposter', role: 'Not in Parasite (Squid Game)' },
      { name: 'Steven Yeun', inMovie: false, roleType: 'Imposter', role: 'Not in Parasite (Minari / Burning)' }
    ]
  }
];

function hashDateStr(dateStr) {
  let h = 2166136261;
  const s = String(dateStr || '2026-12-24');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const spotleByTitle = new Map(
  SPOTLE_MOVIES.map((m) => [m.title.toLowerCase(), m])
);

export const IMPOSTOR_PUZZLES = RAW_IMPOSTOR_PUZZLES.map((p) => {
  const match = spotleByTitle.get(p.title.toLowerCase());
  const realCount = p.actors.filter((a) => a.inMovie).length;
  const imposterCount = p.actors.length - realCount;
  return {
    ...p,
    id: match?.id || p.id,
    posterPath: match?.posterPath || null,
    realCount,
    imposterCount
  };
});

export function getImpostorPuzzleForDate(dateStr) {
  const idx = hashDateStr(`impostor_${dateStr}`) % IMPOSTOR_PUZZLES.length;
  return IMPOSTOR_PUZZLES[idx];
}

export function getOrderedImpostorActors(puzzle, dateStr) {
  const arr = [...(puzzle?.actors || [])];
  let seed = hashDateStr(`order_${puzzle?.id || ''}_${dateStr}`);
  for (let i = arr.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
