"""The sample knowledge base articles: a key for the scenarios, a title, a category and a body."""

ARTICLES: dict[str, tuple[str, str, str]] = {
    "wifi": (
        "Fix a slow or dropping Wi-Fi connection",
        "Networks",
        "Start by finding out whether it's one device or all of them, and one room or the whole building.\n\n"
        "One device: forget the network on that device, then join it again.\n\n"
        "One room: check the access point in that room has a steady green light. If it's amber or off, unplug it for 30 seconds and plug it back in.\n\n"
        "The whole building: restart the router first, wait two minutes, then restart the access points.\n\n"
        "If it still drops after that, note the time it happens and send us the times. We can match them against the network's logs.",
    ),
    "vpn": (
        "Connect to the office network from home",
        "Networks",
        "You need the VPN app and your work sign-in.\n\n"
        "1. Open the VPN app and choose your office.\n2. Sign in with your work email and password.\n3. Approve the prompt on your phone.\n\n"
        "If the app says the connection timed out, check that your home internet works, then try your phone's hotspot. Some public networks block VPN connections.",
    ),
    "printer": (
        "Get an office printer back online",
        "Networks",
        "1. Check the printer's screen for a paper or toner message.\n2. Turn it off, wait 30 seconds and turn it on.\n3. On your computer, remove the printer and add it again.\n\n"
        "If nobody can print, the printer has probably lost its network address. Send us the model and which room it's in, and we'll give it a fixed one.",
    ),
    "outage": (
        "What to do when the internet is down",
        "Networks",
        "Check the lights on the router. A red or missing internet light usually means a fault with your provider.\n\n"
        "Call us rather than emailing, and tell us how many sites are affected. While you wait, you can run card machines and the booking system over a phone hotspot.",
    ),
    "password": (
        "Reset a password or unlock an account",
        "Accounts and access",
        "Use the \"Forgotten password\" link on the sign-in page. The email arrives within five minutes and the link works for one hour.\n\n"
        "An account locks after five wrong passwords and unlocks by itself after 30 minutes. An administrator can unlock it sooner under Settings, then Users.",
    ),
    "users": (
        "Add or remove a member of staff",
        "Accounts and access",
        "An administrator can do this under Settings, then Users.\n\n"
        "To add someone, enter their name and work email and choose a role. They get an invitation that lasts seven days.\n\n"
        "To remove someone, choose Deactivate. Their history stays, and they can't sign in from that moment.",
    ),
    "two-step": (
        "Set up two-step sign-in on a new phone",
        "Accounts and access",
        "If you still have the old phone, sign in, open Security and choose \"Move to a new phone\".\n\n"
        "If the old phone is lost, ask us to reset two-step sign-in. We call you back on the number we hold for your organization before we do.",
    ),
    "calendar": (
        "Connect the booking system to your calendar",
        "Bookings",
        "Go to Settings, then Calendars, and choose Connect.\n\n"
        "Sign in with the account that owns the calendar and allow both reading and writing. New bookings show up within a minute.\n\n"
        "If changes stop syncing, disconnect the calendar and connect it again. This doesn't delete any bookings.",
    ),
    "opening-hours": (
        "Change opening hours and block out dates",
        "Bookings",
        "Regular hours are under Settings, then Opening hours.\n\n"
        "For a holiday or a private event, use Blocked dates instead, so the regular hours stay as they are. Existing bookings on a blocked date aren't cancelled, so check for those first.",
    ),
    "reminders": (
        "Choose when booking reminders go out",
        "Bookings",
        "Reminders go out 24 hours before a booking unless you change it under Settings, then Messages.\n\n"
        "You can send up to two reminders by email or text. If a customer says they never got one, look at Sent messages on their booking to see where it went.",
    ),
    "menu": (
        "Update products and prices in online ordering",
        "Online ordering",
        "Open Products, choose the item and edit the price, description or photo. Choose Publish to make the change live.\n\n"
        "To change many prices at once, export the product list, edit the price column and import the file again. Keep the product codes as they are.",
    ),
    "payments": (
        "Why a card payment fails at checkout",
        "Online ordering",
        "Most failed payments are declined by the customer's bank. The reason shows on the order under Payment.\n\n"
        "If every payment fails, check that your payment provider account is active and that its keys haven't expired. New keys go under Settings, then Payments.",
    ),
    "portal": (
        "Help a patient sign in to the portal",
        "Patient portal",
        "Check the email address on the patient's record is the one they're using. A different address is the most common cause.\n\n"
        "Then send a new invitation from their record. For a parent or carer, add them as a linked person so they have a sign-in of their own.",
    ),
    "backups": (
        "Restore a deleted file from backup",
        "Backups and support plans",
        "We keep daily backups for 30 days and monthly ones for a year.\n\n"
        "Send us the file or folder name, where it was, and the last day you know it was right. Restoring a few files usually takes under an hour. We put them in a new folder, so nothing current is overwritten.",
    ),
    "plan": (
        "What your support plan covers",
        "Backups and support plans",
        "Every plan covers faults, questions and security updates for the systems we built or manage.\n\n"
        "New features, extra sites and new equipment are quoted separately. You can see your plan and its renewal date on your latest invoice.",
    ),
}
