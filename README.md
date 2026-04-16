# FridgePolice 🧊

A roommate food tracking app that correctly handles real-world messy situations.

## Overview

FridgePolice helps roommates:
- Log shared food items in the fridge
- Request portions fairly
- Approve usage by roommates
- Keep inventory accurate even when things go wrong

## The 4 Roommate Disaster Scenarios

This app correctly handles:

1. **Double Allocation** - Prevents two roommates from getting the same last portion
2. **Spoilage** - Automatically expires unapproved food after 48 hours
3. **Identical Items** - Distinguishes between items with the same name (e.g., two ketchup bottles)
4. **Inventory Correction** - Allows admins to fix inventory when it doesn't match reality

## Quick Start

### Prerequisites
- Node.js (v14+) with npm

### Installation & Running

```bash
# Install dependencies
npm install

# Start the server
npm start
```

The server will start on `http://localhost:3001`

### Accessing the App

Open your browser and go to:
```
http://localhost:3001/index.html
```

## Features

### Main Interface
- **Overview Tab**: View all items and add new ones
- **Scenario Tabs**: Dedicated sections for testing each of the 4 scenarios
- **All Requests Tab**: View every portion request and their status

### Per Scenario

#### Scenario 1: Double Allocation Prevention
- Request pizza portions from two roommates
- See how the system prevents both from getting the same last piece
- Test the approval flow with limited quantities

#### Scenario 2: Spoilage Handling
- View all active approvals with their expiration times
- Manually expire requests to see how they're handled
- Understand the 48-hour approval window

#### Scenario 3: Identical Items
- View two "Ketchup" bottles with different IDs
- See how they're tracked completely separately
- Request/consume each bottle independently

#### Scenario 4: Inventory Correction
- Select any item and correct its quantity
- Enter a reason for the correction
- View the complete audit trail of all corrections

## Technology Stack

- **Backend**: Express.js (Node.js)
- **Frontend**: HTML5 + Vanilla JavaScript
- **State**: In-memory (no database needed)
- **API**: REST endpoints

## Project Structure

```
fridge-police/
├── package.json         # NPM dependencies
├── server.js            # Express server + business logic
├── index.html           # Frontend UI
├── Changes.md           # Implementation documentation
└── README.md           # This file
```

## API Endpoints

### Food Items
- `GET /api/items` - List all items
- `POST /api/items` - Add new item

### Requests & Approvals
- `GET /api/requests` - List all requests
- `POST /api/requests` - Request a portion
- `POST /api/approvals/:requestId` - Approve request
- `POST /api/consume/:requestId` - Consume approved portion

### Corrections
- `GET /api/corrections` - View correction history
- `POST /api/correct-inventory` - Correct item quantity

### Utilities
- `GET /api/full-state` - See complete system state
- `POST /api/expire-approvals` - Expire old approvals

## Understanding the Logic

### Double Allocation (Scenario 1)
When approving a request, the system checks:
```
Available = Item Quantity - Sum of All Approved (Unconsumed) Requests
```

If `Requested Quantity > Available`, the approval is **blocked**.

### Spoilage (Scenario 2)
Each approval has a 48-hour window. After that:
- Status automatically becomes "EXPIRED"
- Quantity is freed up for others
- Roommate cannot consume it anymore

### Identical Items (Scenario 3)
Every item gets a unique ID (UUID) when created:
- Even if names are identical
- They're tracked completely separately
- UI shows both name and short ID

### Inventory Correction (Scenario 4)
Admin can update quantity with a reason:
- Old quantity → New quantity recorded
- Reason logged (why it was corrected)
- All corrections visible in audit trail

## Testing Guide

### Test Double Allocation:
1. Go to "Scenario 1" tab
2. Request portion from Roommate B ✓
3. Approve B's request ✓
4. Request portion from Roommate C ✓
5. Approve C's request - **See rejection!**

### Test Spoilage:
1. Go to "Scenario 2" tab
2. See active approvals
3. Click "Expire Old Approvals"
4. Watch approvals change to "EXPIRED"

### Test Identical Items:
1. Go to "Scenario 3" tab
2. Notice two "Ketchup" items with different IDs
3. Each has separate inventory

### Test Correction:
1. Go to "Scenario 4" tab
2. Select an item
3. Change quantity and add reason
4. See it in correction history

## Design Philosophy

**Simple but Correct** - The app only includes logic necessary to handle the 4 scenarios. No unnecessary complexity. Every feature is testable through the UI.

## Implementation Details

For detailed explanation of how each scenario is solved, see [Changes.md](Changes.md)

## Notes

- Data is stored in memory and resets when server restarts
- No authentication required (prototype)
- No database needed (in-memory state)
- Expiration checks happen actively (on consumption) or manually
- CORS enabled for development

## License

MIT
# projectengineeringtrackm3
