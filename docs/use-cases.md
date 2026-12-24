# Use cases

One user, one household list. The user logs in with a Google account that is on the app's allowlist (UC-17).

Terms:

- **Catalog item** (product): a generic product such as "Melk", with a shop section and an icon.
- **Barcode mapping**: the link from one barcode to one catalog item. Made once, by the user.
- **List entry**: a catalog item on the shopping list, in state _to buy_ or _recent_, with a quantity and a note.
- **Inbox**: scanned barcodes that have no mapping yet.

## Scanning

### UC-1 Scan a known product with the handheld scanner

1. The user scans an empty package with the handheld scanner connected to the Pi.
2. The catalog item moves to _to buy_ with quantity 1. If it is already _to buy_, the quantity goes up by one. A barcode named with a variant (UC-5) goes to the line of that product with that note.
3. Any open web page shows a toast with the item name and an undo button. For an unknown barcode the toast offers to name it.

A second read of the same barcode within 1 second is ignored. A buzzer at the scanner beeps the result (UC-16). When the app is not reachable, for instance during an update, the scan is kept and added a moment later; the buzzer plays its own "kept" sound, so there is no need to scan again.

A code that is not a product barcode, such as a QR code with a web address, adds nothing: the buzzer plays the error sound and the system log holds the first characters of what was read.

### UC-2 Scan a new product with the handheld scanner

1. The user scans a barcode that has no mapping.
2. Nothing is added to the list. The scan goes to the inbox.
3. All product connectors are queried in parallel; their results are stored as suggestions.
4. Open web pages show the inbox count on the navigation. A phone with notifications on gets a notification (UC-12).
5. The user names it later (UC-5). The waiting scans are then applied to the list.

### UC-3 Scan with the phone camera

1. The user opens the scan page on the phone. The camera stays open; a code can also be typed: the field for it is folded away at the bottom, and a small handle in the middle above it slides it open and folds it away again (no motion when the device asks for reduced motion).
2. A known barcode is added at once (same rules as UC-1), with a toast and an undo button. One toast shows at a time: the next one takes its place. The barcode may be held level or upright.
3. An unknown barcode pauses the camera and opens the naming prompt (UC-5). After naming, the item is added, unless the cart in the prompt is off, and scanning resumes.

### UC-23 Collect products while shopping

1. In the shop the user turns on the toggle on the scan page. It stays on while the app is open and is off when the app starts.
2. A scan with the phone of a product that is _to buy_ moves it to _recent_, whatever its quantity. A toast offers undo. A product that is not on the list, or is already recent, is left alone and the toast says so; nothing is added.
3. An unknown barcode opens the naming prompt as usual. It offers the products on the list to pick from, or the search to pick or create another product. The product picked is collected if it is on the list; a product that is not on the list stays off it, and only the barcode learns its product.
4. While the toggle is on, the products to buy show below the camera, grouped by section. The list takes 60% of the page however many products it holds, and scrolls past that; the camera picture keeps the rest ([0145](decisions/0145-fixed-list-one-message.md)). A tap on a product checks it off with an undo, as on the list page. Turning the toggle off takes the list away.
5. The handheld scanner does not follow the toggle: it always adds.

A barcode scanned with the toggle on but named later, from the inbox, is still collected, not added.

### UC-4 Undo the last scan

1. The user taps undo on the toast or on the history page.
2. The effect of the last scan is reversed: the quantity goes down by one, or the entry returns to its previous state.

## Naming

### UC-5 Name a barcode (once per barcode)

1. The prompt shows the barcode, a proposal, and every connector suggestion (title, brand, category, photo, and the logo of the source it came from). When a source gave no answer, the prompt says which one and offers to try again. Tapping a suggestion copies its title into the search field and marks that suggestion with a coloured border and a check mark.
2. The proposal comes from Google's Gemini when a key is set ([0142](decisions/0142-ai-names-unknown-barcodes.md)): asked once right after the lookup and again on "try again", it picks an existing product with a variant, or a new name with a section and an icon. A new name that equals a product is that product. While Gemini is being asked, the suggestion card spins its icon and shows the rules' proposal so far, which the user can already take. When there is no key, the call fails or the answer names no product, the rules propose instead: the proposal names the existing product the shop title mentions, the most specific one first ("AH Geraspte kaas" gives Geraspte kaas), or a more generic one with the rest of the title as variant ("AH Jonge kaas 48+" gives Kaas, variant Jonge), or a new name without brand and amount. One tap links it, with the variant field filled in from the proposal and still editable; for a new name the tap opens the new product form, with Gemini's section and icon when it gave them. Otherwise the user picks an existing catalog item from the search field, which lists matches while typing; the arrow keys move through them and Enter takes the one marked, the first by default. The search ignores case, accents and extra spaces: "creme" finds Crème fraîche. The proposal's variant belongs to the proposal: it leaves the variant field as soon as the search field has text, so another product is never linked with it, and the field always shows what will be kept. A variant the user typed, such as "volkoren", stays whatever is picked and is not replaced when the lookup answers later; it is kept with the barcode, whose scans go to the line of the product with that note.
3. If no item fits, the user chooses "new product" in the same list and fills in the form: name, shop section, icon from a visual picker, emoji. "New product" is not offered for a name that matches a product apart from case, accents or spaces, and the app refuses to create one, naming the product that exists. Spaces at the ends of a name, and double spaces inside it, are removed on saving. The section comes from the proposal for a new name from Gemini, else from the shop's category when a suggestion has one the app knows, and is otherwise guessed from the suggestions and the name.
4. The cart button beside the variant field decides whether naming adds ([0143](decisions/0143-naming-without-adding.md)). On, the waiting scans go on the list (or are collected, UC-23). Off, the barcode is only linked and its waiting scans are dropped, as "Cancel scan" drops them. The cart keeps its setting from prompt to prompt while the app is open and is on when the app starts, so a stack of new packages is named by turning it off once. A known barcode is added as always.
5. "Later" leaves the barcode in the inbox. "Cancel scan" discards the waiting scans and removes the barcode from the inbox.
6. The mapping is saved. Every later scan of this barcode is automatic.

The inbox page lists every waiting barcode and opens the same prompt.

### UC-6 Manage products and mappings

The products page is for the owner and is reached from the Management group of the System page. It lists every catalog item as a tile, in collapsible shop sections, with a search field. Each catalog item has its own management page, which every account can still open from a product on the list:

- It shows the item's name, section and icon, and every barcode attached to it. Each barcode is drawn as a scannable image with its number, the product title a connector suggested, how often it was scanned and when it was last scanned.
- Rename the item, change its section, emoji or icon, mark it as always in the house with a tick box, or delete it. A new name that matches another product apart from case, accents or spaces is refused. A recipe leaves a product with that mark unticked when it goes on the list (UC-21); the handheld scanner still adds it. The bin sits next to Save and asks first, in the same row. A product that recipes use cannot be deleted: the bin then says in how many recipes it is, and offers only the way back. A tap on the product's icon, marked with a small pencil, opens the icon picker. The icon picker opens over the whole screen, with the search field at the top and the grid filling the rest. It shows the icons as a searchable grid; "none" comes first, then the product's standard icon from the seed data when it has one.
- Move a barcode to a different catalog item, or detach it. A detached barcode returns to the inbox on its next scan.
- Look barcodes up by name, without a package to scan: the search button beside the barcodes opens a sheet with a search field that starts with the product's name. It lists what Open Food Facts finds for those words in the Netherlands, at most ten: title, brand, size and barcode, with the logo of every source that knows the barcode. Other words, such as the brand before the name, give other hits. Ticking a hit shows its variant, proposed from the title and free to change; the button at the bottom links every ticked barcode to the product. A barcode that already belongs to a product has no tick box and names that product. A code a shop made up for its own scales or shelf comes last. A barcode linked this way counts no scans until its package is scanned.

The drawn barcode is there to recognise which package a number belongs to, and to rescan it from the screen with the handheld scanner when testing.

## Shopping list

### UC-7 Shop from the list

1. The list page shows _to buy_ tiles in red, grouped by shop section, each with icon, name, quantity and note. _Recent_ tiles follow in green.
2. Tapping a red tile checks it off: it moves to _recent_ and its quantity resets. A toast offers to undo it, which puts the product back with its quantity and note.
3. With a weak or missing connection the app opens from the page kept on the device, without waiting for the network, and with the last known login; the login check runs in the background and sends the app to the login page when the login ran out. Only on a device that never logged in does it wait for the login check, at most 5 seconds. Without a connection, or when the server does not answer within 5 seconds, the app still opens and shows the list as it was last loaded, with a banner saying from when it is; when the connection returns it reloads by itself. Checking off, putting a recent product back, and changing quantity or note work without a connection, and on a connection too weak to answer within 5 seconds: the tile changes at once and shows a small clock until the change has been sent. While the banner shows, the clock is there at once; only the first change on a connection that stops answering gets it after 5 seconds. The banner counts the changes that wait. If the same product was changed at home in the meantime, for instance by a later scan, that later change wins and a toast says the list was updated from the server.

### UC-8 Add or edit by hand

- Tap a _recent_ tile to put it back on the list.
- Search the catalog and add an item without scanning; the search ignores case, accents and extra spaces. Every line of a found product that is already on the list shows in the results in the list colour, with its note and "+1"; tapping one raises that line's quantity by one. A plain tile next to them starts a new line without a note, unless there already is one.
- A product can be on the list more than once, each line with its own note (Kaas: jong, belegen, cheddar). Give the line a note, then add the product again from the search for the next one. Giving a line the note of another line of the same product merges them, quantities added.
- When the search finds no exact match, create the product from there: name, section, icon, emoji. It goes on the list at once.
- Open a tile's menu to change the quantity with plus and minus, edit the note, or jump to the product's management page.
- At quantity 1 the minus button takes the product off the list and moves it to _recent_, the same as checking it off.
- A _recent_ tile has a menu too: put it on the list, edit the product, or remove it from _recent_ after a confirmation. Removing only clears it from the list page; the product and its barcodes stay.

### UC-29 Show a membership card at the till

1. The card button beside the search field of the list, or "Membership cards" on the System page, opens the cards of the account that is logged in. Another account sees its own cards and none of these.
2. The plus opens a sheet: the shop, from a list of Dutch chains in groups (groceries, drugstore and beauty, building supplies and garden, pets, clothing and sport, other) with "Other" last, the code, a name of the user's own and details. The kind of code (EAN-13, EAN-8, Code 128 or QR) follows from the code: an EAN number with a right check digit is EAN, otherwise the kind the shop usually has when the code fits it, otherwise the first kind it fits ([0177](decisions/0177-card-code-kind-follows-from-the-code.md)). A card of "Other" needs a name; for a known shop the name may stay empty.
3. The code is typed, or read: the camera button shows the camera, which reads a plastic card, and a button that reads the code from a chosen picture, such as a screenshot of the shop's own app. Reading sets the kind with the code, and the card keeps that kind while the code fits it.
4. While the code fits its kind, the sheet draws it. A number of EAN length with a wrong last digit stays EAN unless the shop's usual kind fits it, so a typo cannot be saved. Spaces in a typed number are left out, whatever its kind.
5. The details field, below the name, holds details, such as a member number or the date a card runs out; it may use markdown. It may stay empty.
6. A saved card opens over the whole page in the colour of its shop: the shop's logo, the code drawn large in black on white, and the number below it. The till scans it from the screen. A card with details has a row "Details" under it, closed; a tap opens them, shown as markdown, so they are not on screen while the phone faces the till. On a QR code, the button at the bottom left of the page switches to the older drawing of the same code and back, for a till that refuses the first one; every card opens with the new one ([0181](decisions/0181-card-qr-codes-packed-like-the-shops.md)).
7. The cards page shows every card as a tile in the colours of the theme, like a product tile, with the colour of its shop as a bar on top and its logo as a sticker with a white edge ([0180](decisions/0180-card-tiles-take-the-theme.md)). The favourites come first, larger and with a gold star, and the other cards follow below a gap, smaller ([0178](decisions/0178-favourite-membership-cards.md)); both groups are sorted by name, the shop's name with the card's own name, without regard to case or accents ([0179](decisions/0179-membership-cards-sorted-by-name.md)). The star beside the pencil on a card's page makes it a favourite or not: hollow, or gold on a white pill for a favourite. The pencil opens the same sheet to change the card, or to delete it after a question.
8. Cards are kept on the device with the list, so a card shows without a connection. Adding and changing one needs a connection.

## Recipes

### UC-20 Keep recipes

1. The Recipes tab lists the recipes under a heading per category, in a fixed order: breakfast, lunch, dinner, soup, salad, dessert, baking, snack, other. A category without recipes is not shown. Within a category the recipes are tiles, at least two beside each other on a phone, by name. A tile is the picture of the recipe with, over its bottom, the name on at most two lines and the icons of its products, as many as fit whole, never a part of one; at its top right is the button that puts the recipe on the list. A recipe without a picture shows the icon of its category in that place. A theme may colour the band behind the name and lay a filter over the picture. Above the tiles is a search field, set apart from the buttons above it, that filters on the name. Under the search field is a row of buttons with an icon each: the first shows all, the others one category that has recipes. A button narrows the page to its category; the same button or the first one shows all again. The row is not there while every recipe has the same category.
2. "New recipe" opens an empty form: a name, a category, a description, a link to the source, a picture and the products. The picture button opens the phone's own choice between the camera and the photos; the chosen picture then lies under a frame in the shape of a tile, where one finger moves it and two fingers or the slider enlarge it, and what the frame holds becomes the picture. Under the buttons is a field for the address of a picture on the web: its button fetches that picture and lays it under the same frame. A second button removes the picture. All of it takes effect when the recipe is saved. The link may stay empty; a text that is no web address cannot be saved. No category is picked yet, and the recipe can be saved only once one is. A product is picked with the product search, where a product that does not exist can be made; each is one line with its note and its quantity. Picking a product that is already in the recipe without a note counts it up; the minus of a product that is down to one is a bin that takes it out. The products are dragged by their row into the order they are saved and shown in.
3. A recipe opens to read as one text: its name with its category under it, its picture when it has one, a heading "Ingredients" with a line per row, a heading "Preparation" with the description shown as markdown under it, the link to its source when it has one, named after its site and opened in a new tab, and its code. A line is the text of its row, the ingredient as the cook reads it; a row without one shows its product, note and quantity. The products themselves are not shown here: they show in the form and on the tick sheet. In the form each product has a text field under it for that line, with what the row shows without one as its placeholder. The pencil at the top right turns it into the form; Save and Cancel go back to reading. The form ends in one row: cancel, save and, for an existing recipe, delete, which asks first in that same row.
4. Recipes are shared by every account.

### UC-21 Put a recipe on the list

1. The button on a recipe's tile puts every product on the list at once. A product that is already to buy goes up by the recipe's quantity. When the recipe holds a product that is marked as always in the house, the button opens the sheet of step 2 instead.
2. The button on the recipe's own page opens a sheet with every product ticked, except the ones marked as always in the house: those start unticked, with a small sign on their row. The user unticks what is in the house and confirms; only the ticked products go on the list.
3. A message names the recipe and how many products went on the list, with an undo that takes the whole recipe back in one step.
4. Without a connection both buttons work: the products show on the list at once, the banner counts one waiting change, and the recipe is sent when the connection is back, with the moment of the tap in the history. The message then has no undo.

### UC-24 Scan a recipe code with the handheld scanner

1. The user scans the code of a recipe with the handheld scanner.
2. Every product of the recipe goes on the list, as with the button on a recipe's row. The buzzer plays the recipe sound, and open web pages show a message with the recipe's name and an undo.
3. A product in the code that no longer exists is left out. The buzzer then plays its own sound, the message says how many are unknown, and a phone with notifications on gets a notification.
4. A recipe the app does not have, or no longer has in this form, is offered in the inbox with its name and number of products. Save keeps it, with the products that exist and the category "other", and opens it in the form; ignore drops the offer. A recipe whose name is taken can only be ignored. The same code scanned again while it waits is one offer.
5. The history shows the scan as one line; one undo takes the whole recipe back.

### UC-25 Scan a recipe code with the phone camera

1. The user points the camera of the scan page at the code of a recipe.
2. The camera pauses and a sheet shows the recipe's name with every product ticked. A product that no longer exists is greyed and cannot be ticked.
3. The user unticks what is in the house and confirms. Only the ticked products go on the list, with a message and an undo as in UC-21. The history shows one line, from the phone.
4. For a recipe whose name the app does not have, the sheet has a box to keep the recipe. Ticked, the recipe is stored at once with the products that exist. Unticked, the recipe is offered in the inbox as in UC-24.
5. Closing the sheet adds nothing. The camera goes on either way, and reads the same code again only after three seconds.
6. A recipe code that cannot be read gives a message and nothing else.
7. Without a connection the sheet works the same; the addition waits as in UC-21.

### UC-22 Print recipe codes

1. The print button on a recipe's page prints its code.
2. On the Recipes tab, the choose button gives every tile a tick box where its button was; a tap on the tile ticks it. The print button, which shows how many are ticked, prints the codes of the ticked recipes; the cross leaves choosing.
3. The sheet is A4 with three codes across and four down, each 50 mm wide with the recipe's name below it. Short marks at the edge of the page show where to cut, so a cut-out code has no line on it. More than twelve go on to the next page. In the app on the home screen of an iPhone the button opens the share sheet with the sheet as pictures, one per page; Print is among its choices.
4. A code holds the recipe as it was saved. After a change to the recipe it has to be printed again.

### UC-27 Review a draft product

A draft is a product that a recipe import (UC-28) made because the app had none for an ingredient.

1. A draft lives only in recipes. The list search and the search for naming or moving a barcode leave it out, and the app refuses it on the list and for a barcode. The product search of a recipe does offer it.
2. Putting a recipe on the list leaves its drafts out. The tick sheet shows a draft greyed, with its icon and name and no tick box; the button on a row of the Recipes page adds the rest and says how many were left out.
3. While a recipe holds a draft, its code is drawn with a large warning sign over it, the print button on its page is off, and it cannot be picked for the sheet of codes.
4. The owner finds every draft in the inbox, as a row with its icon, name and section; the inbox count of the owner includes them. Other accounts do not see these rows.
5. The row opens the product page, which marks the product as a draft and shows no barcodes. The owner changes the name, section and icon there, and then either confirms it, which makes it an ordinary product, or replaces it by an existing product. Replacing puts that product in every recipe that used the draft, quantities added where the recipe already had it with the same note, removes the draft. After confirming or replacing, the app goes back to the inbox; the back link of a draft's page leads there too.

### UC-28 Import a recipe from a link or text

For the owner, when the Pi has a key for the AI service. Without one the button is not there.

1. The Recipes page has a button with a link sign beside "New recipe". It opens a sheet with one text field: paste a link to a recipe page, or the text of a recipe. The sheet reads what was copied and puts it in the empty field; an iPhone first shows its own "Paste" bubble for that. While the import runs a bar moves under the field.
2. The import button sends it. It takes a few seconds, up to a minute; the button shows a clock meanwhile and the sheet stays.
3. The recipe is saved and opens: the name, the category the model picked from the fixed set ("other" when it picked none of them), the ingredient lines as the recipe gave them, and a description with the servings and the steps. For a link, the link it came from is under the description, named after its site. Each line belongs to a row with the product to buy. Something that is counted is the quantity; an amount that is weighed or measured is in the note, after the variant: "Bruin, 500g". The pencil changes what is wrong; the recipe can be deleted there too.
4. An ingredient the app has no product for became a draft product (UC-27), marked with a warning sign behind its line. So did an ingredient for which the model picked a product whose name is not in the line: "harissa" does not become Pikante saus. An ingredient that goes by another name than the product, such as "romaatjes" for Cherrytomaten, becomes a draft too; replace it at its review.
5. A recipe of the same name exists already: the new one gets a number behind its name.
6. No recipe could be read, which happens when a site refuses to be fetched: the sheet stays with the text in it and the app says to paste the recipe text instead of the link. When the AI service fails, the app says the import failed.

## Oversight

### UC-9 Scan history

A page lists recent scans: time, source (handheld or phone), barcode, result (added, counted up, collected, not on the list, needs naming, ignored, undone). A recipe is one line with its name, how many products it put on the list and where it came from (the app, the phone or the handheld scanner); a tap shows those products with their quantities. It also undoes the last scan, a recipe as a whole, and it is the debugging view. A scan of a barcode that is still unnamed and whose lookup failed at a source carries a warning icon; tapping it opens the naming prompt, which can ask that source again.

### UC-10 Hands-off updates

1. A change is pushed to `master`.
2. GitHub Actions checks it, builds new images, starts each once, and publishes them.
3. Within minutes the Pi pulls them, with the compose file and scripts of that version, and restarts the app, with no action from the user. Data survives the update, and open pages reconnect by themselves. A script of the new version that does not parse is not installed; the Pi keeps the one it has.
4. An open app, also one that was waiting in the background on the phone, reloads itself when the update changed the web app. It stays on the same page. While the user is typing, has a panel open or is scanning with the camera, it waits until the next change of page or the next return to the app.

### UC-11 Scanner and system log

A page shows a live log of what the system is doing, in a monospaced, terminal-like view in the colours of the theme: scanner connected or lost, every raw read with its result, connector lookups and failures, notifications sent, start-up and seed messages. New lines appear as they happen; the page starts with the most recent few hundred lines, also after a restart. A line of the log file that cannot be read is skipped, and the rest still shows. It answers "did my scan arrive, and what happened to it" without SSH.

### UC-12 Notification for an unknown product

1. On the System page the user turns on notifications for the phone, once, and can send a test notification. Only the push services of the browser makers are accepted.
2. Later, someone scans a package with the handheld scanner and the barcode has no name yet.
3. The phone shows a notification with the proposed product and its variant, or else the shop's product name, and the barcode; the app icon shows how many barcodes wait in the inbox.
4. Tapping the notification opens the inbox, where the barcode gets its name.

### UC-13 Nothing lost when the Pi dies

1. Every hour in which something changed, the Pi pushes the database as readable SQL to a private repository.
2. After a dead SD card the user installs the app on a new card, loads the latest dump and has the catalog, mappings, list and history back, missing at most the last hour.

The updater, the firewall script and the backup script are tested with bats against stand-ins for Docker, iptables, git and sqlite3 (`deployment/test/`).

### UC-16 Choose the scanner sounds

1. A buzzer at the scanner beeps after every handheld scan: by default a short slide up for a product added, two of them for counted up, a beep and a slide up for an unknown barcode, two slides down when the scan did not arrive.
2. On the sounds page, reached from the System page, a toggle beside the title chooses where the play buttons play: on the scanner's buzzer (the default) or on the device itself, as a square wave like the buzzer's. A second tap on the device button opens a volume slider for it. Each device remembers its own choice and volume. The events have a card of their own: each event shows its sound with a small small staff and a play button. A tap on the row opens a popup to pick "no sound", "random tune" or a sound, with the noises first and the tunes after them, each under its own heading; the choice is saved and played at once on the buzzer.
3. A sound is made of blocks: beep, pause, trill (4 to 40 per second), buzz and slide, each with a duration, as many as fit in 10 seconds. A beep, a trill and a buzz have a note, from C6 to B7, chosen with a slider that shows its name and its hertz; a slide has a first and a last note and glides from the one to the other. Every sound is shown as sheet music: the notes two octaves lower than they sound, without bars. A beep with a pause after it is a note with a staccato dot, a pause a rest, a trill a note with tremolo slashes, a buzz a note with a cross head, a slide a glissando line to its last note. A sound that fits no steady tempo is rounded to the nearest note values. Noises and the events show a small staff in their row; a tune shows a staff across the whole width below its name, in the tab of tunes and in the picker; the editor shows a large staff that follows every change. A sound plays on the device even with an iPhone's mute switch on. While a sound plays on the device, what sounds lights up on its staffs and jumps up a little: a note with its beam, tie or glissando line, and a rest for its written length. It fades in just before it is heard and fades out quickly after. On the scanner nothing lights up. In the editor popup the user names it, changes, adds, moves and removes blocks with sliders, plays it on the buzzer before saving, saves it, saves a copy as a new sound, named with "(kopie)" added, and goes on editing the copy with its name selected, or deletes it, after a confirmation, when no event uses it. A new sound made from an event's popup goes to that event.
4. Below the events comes the button for a new sound, and below that the sounds in a card of its own, in two tabs: noises and tunes. Each row plays its sound and opens it for editing, to compare them and to check the buzzer works.
5. When a newer version goes live, the buzzer plays the sound chosen for "New version live" (by default a fanfare of four notes) once, as soon as the scanner service is connected to it. A restart of the same version, for instance after a reboot, stays silent, and so do a rollback to an older version, the way back from it to a version that was announced before, and a first install; "no sound" turns the announcement off.
6. When the scanner service starts, after a start of the Pi, a restart or an update, the buzzer plays "Scanner started", by default a random tune. "Random tune" can be chosen for any event, beside "no sound": each time the event plays, one of the sounds marked as tune plays. A toggle in a sound's editor marks it as tune, and the list of sounds shows the mark. Twenty-nine tunes are built in and marked, from Shave and a haircut and the Wilhelmus to Für Elise and the Imperial March.

### UC-18 Say what is wrong or missing

1. Anyone who is logged in can write a remark: a wish, a bug or a note. Three ways to start: the "Write" button on the Feedback row of the System page, a row that itself opens the Feedback page; pointing at a part of the app; or the Feedback page.
2. Pointing: "Point" on the System page puts a bar at the top, "Tap what you mean". The tabs keep working, so the user can walk to the page it is about: a tap on another tab navigates. The next tap on the page picks that part and does nothing else: a product is not checked off by it. A tap on the tab that is already active picks that tab, so the bottom menu can be pointed at too. A quicker way to pick a part at once on a computer: a right click, also on a tab. In a text field a right click keeps the browser's own menu. The hint under Feedback on the System page fits the device: on a touch screen (coarse pointer) it explains pointing and the active-tab tap, on a computer it names the right click first and pointing second.
3. The sheet says which part the remark is about, asks for the kind (wish, the leftmost, is the default) and the text, and sends it, also with Ctrl+Enter (Cmd+Enter on a Mac). Below the text are three buttons: close, which keeps the text for next time, the bin, which closes and clears it, and send. Escape and a click outside close it and keep the text. The app adds the page, the part pointed at, its version and a few facts about the device. It never adds what was typed in a field. The text may use markdown (bold, italic, strike-through, code, links, lists, headings, quotes, code blocks); the Feedback page shows it rendered. While typing, the field shows the plain text.
4. The writer gets a thank-you and nothing more: no promise and no state to follow. The remark is on the Feedback page, where each account sees its own.
5. Without a connection the remark is kept on the device and sent when the connection is back; the sheet says so.
6. The owner sees every remark on the Feedback page, is told about a new one from another account by a notification and a message on screen, and can mark a remark as handled (after a confirmation in a dialog, which Enter confirms) or reopen it. Handled remarks sit behind a "handled" item with their number, collapsed until it is tapped. Each remark shows what can be done with it at the top right: a single action as a button, two or more under a ⋮ menu (for the owner: send to GitHub, edit, handle or reopen, reject; for a writer: edit, reject).
7. The owner can edit the text and kind of any remark and a writer those of their own, until the remark is on GitHub; after that it is locked. Edit is in the remark's actions at the top right: the text turns into a field with Save (also Ctrl+Enter) and Cancel. The kind (bug, wish or note) is chosen in the same form, starting at the current one, and is saved with the text; the page and the part pointed at stay as written.
8. The owner can reject any remark and a writer can reject their own. After a confirmation the remark is hidden from the list for everyone; the row stays in the database (a soft delete, state `rejected`). A remark that is already on GitHub cannot be rejected.
9. The owner can send a remark to GitHub as an issue. The app first shows exactly what would be sent and warns that the repository is public. The first option, ticked by default, asks the agent on GitHub to handle it; the owner unticks it to send a plain issue. The account of the writer and the details of the device stay out unless the owner ticks them. When the agent is asked: the issue says it comes from the owner, the agent implements it in a pull request unless a question is open, and labels the issue with its verdict. When sending fails, the error message says why: GitHub did not accept it or could not be reached (try again later), sending is not set up, or the remark is already on GitHub. When the remark was changed after the owner opened the preview, nothing is sent: the app says the remark changed and shows the new preview. The send sheet and the sheet that closes a remark have the action first and the close button at the right, like every popup.
10. A remark that is on GitHub shows how far it has come on the Feedback page, under its issue link: sent and not picked up yet, the agent is looking at it, the agent has questions, too large (plan made), cannot be done, the report does not hold, ready for review (with the number and title of the pull request, linked), merged but not in a release yet, released in a named version that this app does not run yet, live (the version this app runs contains it), or closed without a change. The page asks again every minute while it is open. When GitHub is slow or cannot be reached the page does not wait for it: after two seconds it shows the last known state, or none.
11. The owner sees how many remarks are still open and not on GitHub yet, as a number on the Feedback row of the System page and on the System tab. Other accounts see no number. The number follows on every open device when a remark is written, changed, handled, rejected or sent.

### UC-19 See what changed in each version

1. Every account that is logged in finds "What's new" in the "This device" group of the System page.
2. The page lists the releases, newest first. Each shows a summary line, the version and the date and time it was released.
3. A tap on a release opens its individual notes; a second tap closes them, and opening another closes the first.
4. The notes are the changes between a version and the one before it, in English, oldest first; the first is the summary. Versions from the first one onward are filled in, and each new version brings its own entry.

## Using it as an app

### UC-14 Install on the phone

The user adds the site to the home screen from the browser's share menu. It then opens full screen with its own icon and name, and can receive notifications.

### UC-26 Pull down to refresh

On the phone the user pulls a page down while it is scrolled to the top. The whole page moves down with the finger and a spoked spinner, like the one on iOS, shows above it. Past a threshold the page reloads, held down with the spinner turning: Feedback and the scan history their own data, every other page the list, inbox, recipes and products. The changes that still wait for a connection are sent first.

### UC-17 Log in

1. Opening the site without a session shows a login page with one button, "Log in with Google".
2. The user picks a Google account. An account on the allowlist gets in and stays logged in on that device for 90 days, longer when the app is used, up to a year after the login; then it logs in again.
3. Any other account is sent back with "this Google account has no access".
4. The System page shows the account and a red logout button, which asks for confirmation. Logging out ends the account's login on every device, not only this one.

### UC-15 Language and appearance

The System page has three groups. "This device", for every account: Dutch or English, on one row a theme from a list and, beside it, automatic, light or dark appearance as three icons, the chosen one with its name (thirty-one themes in groups, see [0120](decisions/0120-themes-beside-light-and-dark.md); each has a light and a dark version and follows the appearance), on the same row a button that shows the theme of the season (Easter, King's Day, Halloween, Sinterklaas, Christmas) in place of the chosen one until the season is over, all of it remembered per device, notifications for this device on or off, feedback, the membership cards (UC-29) and the changelog (UC-19). "Account": the address that is logged in and the logout button. "Management", for the owner only: whether the live connection is up, the handheld scanner, with its state ("connected") at the top right of its row next to the title and the time of its last scan below, and rows that open the products (UC-6), the sounds at the scanner, the scan history, the system log and the design system, which shows every theme in light and dark side by side, in rows that scroll sideways together. The running version stands below it. The owner also gets the test notification button. Other accounts do not see the management group, and the server refuses them the data behind it, also on the live connection: the log, the scanner's state and its sounds reach only the owner's pages. The language and appearance buttons tell a screen reader which one is chosen.

For a screen reader every dialog is named by its title, every search field by its placeholder, and icons are left out where a button already has a name. The browser test checks every page and every theme for accessibility.
