# UNO Online

## Run locally
Install Node.js, open a terminal in this folder, and run `npm install` followed by `npm start`. Open http://localhost:3000.

## Deploy on Render
Upload the project files to a Git repository. Create a Render Web Service using Node, build command `npm install`, and start command `npm start`. Use the resulting public URL. The JSON account file is stored on the server; free Render instances may reset it on redeployment or restart.

## Playing
Create an account and choose a card back. Select Computer Battle or Live Battle. For live play, two different accounts must select Live Battle. Match the current color or symbol, or play a wild and choose a color. Draw when no card matches; play the drawn card or pass if it matches. Skip and Reverse skip the other player in two-player mode. Draw Two and Wild Draw Four also skip the opponent. Declare UNO with one card left; the opponent can catch a missed declaration before taking their next action. A win awards 100 coins. Store items can be equipped in Inventory.

## Testing checklist
- Register two accounts; check invalid login and remember username after reload.
- Play a computer game and check the win/loss and coin totals.
- Join a live game from two devices with different accounts. Check both turns and card counts.
- Turn off Wi-Fi on one device for at least 13 seconds. The other should see a disrupted battle with no recorded win/loss. Reconnect and return to the menu.
- Start another live battle and intentionally leave; check the loss and opponent win.
- Buy an item after earning coins, equip it, then log in from another device and check account details, inventory, and leaderboard.
- Verify deal, draw and discard animations in the browser.
