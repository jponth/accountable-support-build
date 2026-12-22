"""The support team and the customers, who are the ones in Accountable's sample data.

Everyone is made up. Each organization's first contact is its main contact.
"""

TEAM = ("Callum Brooks", "Mina Castellanos", "Rosa Lindgren", "Theo Banerjee")

# Organization, industry, then the name and job title of each contact.
CUSTOMERS: tuple[tuple[str, str, tuple[tuple[str, str], ...]], ...] = (
    ("Harbor & Pine", "Hospitality", (("Sam Carter", "Owner"), ("Joanna Pike", "Front of House Manager"))),
    ("Lantern Hotels", "Hospitality", (("Elena Petrova", "Head of Operations"), ("Hugo Marchetti", "Reservations Manager"))),
    ("Cobalt Ridge Roofing", "Construction", (("Owen Walsh", "Managing Director"), ("Kirsty Doyle", "Office Administrator"))),
    ("Northlight Dental", "Healthcare", (("Priya Nair", "Practice Manager"), ("Tom Ashworth", "Reception Lead"))),
    ("Quarry Lane Brewing", "Food and drink", (("Ben Adler", "Co-founder"), ("Zoe Whitlock", "Taproom Manager"))),
    ("Kestrel Freight", "Logistics", (("Jonas Weber", "Operations Director"), ("Amara Diallo", "Dispatch Manager"))),
    ("Fernhill Veterinary", "Healthcare", (("Marcus Bell", "Practice Owner"), ("Lucy Tran", "Head Receptionist"))),
    ("Bluebird Bakery", "Food and drink", (("Ines Moreau", "Founder"), ("Dylan Price", "Shop Manager"))),
    ("Saltmarsh Studio", "Professional services", (("Noah Kim", "Creative Director"), ("Freya Holt", "Studio Manager"))),
    ("Oakhaven Care", "Healthcare", (("Grace Lindqvist", "Finance Director"), ("Isaac Boateng", "Care Coordinator"))),
    ("Stonebridge Accounting", "Professional services", (("Aisha Rahman", "Partner"), ("Colin Mercer", "Practice Administrator"))),
    ("Tallgrass Foods", "Food and drink", (("Tomás Reyes", "Supply Chain Manager"), ("Beth Sorensen", "Customer Orders Lead"))),
    ("Greyfriars Property", "Real estate", (("Daniel Osei", "Portfolio Manager"), ("Megan Frost", "Lettings Coordinator"))),
    ("Juniper Health", "Healthcare", (("Hannah Okafor", "Chief Operating Officer"), ("Raj Patel", "Clinic Manager"))),
    ("Brightwater Solar", "Energy", (("Ana Costa", "General Manager"), ("Felix Brandt", "Installations Planner"))),
    ("Marlowe Insurance", "Financial services", (("Li Wei", "IT Director"), ("Sophie Grant", "Claims Team Lead"))),
    ("Pennant Sports Club", "Education and leisure", (("Leo Marsh", "Club Manager"), ("Tara Quinn", "Membership Secretary"))),
    ("Willow Creek Schools", "Education and leisure", (("Fatima Haddad", "Business Manager"), ("George Ellery", "IT Coordinator"))),
    ("Ironwood Joinery", "Manufacturing", (("Ruth Adeyemi", "Owner"), ("Liam Foster", "Workshop Manager"))),
    ("Foxglove Interiors", "Retail", (("Maya Lund", "Showroom Manager"), ("Oscar Bright", "Sales Assistant"))),
    ("Copperline Electric", "Construction", (("Carlos Vega", "Operations Manager"), ("Heather Lowe", "Scheduling Coordinator"))),
    ("Summit Trail Outfitters", "Retail", (("Nora Hale", "Head of Ecommerce"), ("Eli Navarro", "Web Content Editor"))),
    ("Alder & Finch Legal", "Professional services", (("Yuki Tanaka", "Office Manager"), ("Edward Lyle", "Associate"))),
    ("Redwood Print", "Manufacturing", (("Peter Novak", "Plant Manager"), ("Alice Grady", "Production Planner"))),
)
