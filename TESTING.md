# FridgePolice Testing Guide

This guide will walk you through testing all 4 scenarios of the FridgePolice app.

## Prerequisites

- Node.js installed
- Server running: `npm start`
- Browser open to `http://localhost:3001/index.html`

## Scenario 1: Double Allocation Prevention ✅

**Goal**: Prevent two roommates from getting the same last portion (25% pizza)

### Steps:
1. Go to "Scenario 1: Double Allocation" tab
2. You'll see the Pizza item with 0.25 quantity
3. **First request**:
   - Select "Roommate B" from dropdown
   - Keep quantity at 0.25
   - Click "Request Portion" → Should say "Portion requested"
4. **Approve first request**:
   - Click "Approve" button on Roommate B's request
   - Should see: "Portion approved for Roommate B"
5. **Second request**:
   - Select "Roommate C" from dropdown  
   - Keep quantity at 0.25
   - Click "Request Portion" → Should say "Portion requested"
6. **Try to approve second request**:
   - Click "Approve" button on Roommate C's request
   - **Should see error**: "Cannot approve. Only 0 available now..."
   - This proves the system prevented double allocation ✅

### What Happened:
- Roommate B's approval consumed the 0.25 available
- When C tries to request the same amount, the system checks: `Available = 0.25 - 0.25 (B's approved) = 0`
- C's request cannot be approved because it requires 0.25 but only 0 is available

---

## Scenario 2: Spoilage Handling ✅

**Goal**: Handle approved but unconsumed food that spoils after a time window

### Steps:
1. Go to "Scenario 2: Spoilage" tab
2. You'll see "Active Approvals" section
3. **Make an approval** (if not already done):
   - Go to overview tab, request milk
   - Approve it
   - Return to Scenario 2
4. **View active approvals**:
   - You'll see all approved (but not consumed) requests
   - Each shows how many hours until it expires
5. **Expire old approvals**:
   - Click "Expire Old Approvals" button
   - Should see message: "X old approvals have expired"
6. **Check status**:
   - Go to "All Requests" tab
   - Expired requests will show status "EXPIRED"
   - These can no longer be consumed

### What Happened:
- Each approval automatically expires after 48 hours
- If a roommate doesn't consume it in time, the approval becomes invalid
- The quantity is freed up and never deducted from the item
- This prevents food from being blocked forever while spoiling

---

## Scenario 3: Identical Items Distinction ✅

**Goal**: Distinguish between two items with the same name

### Steps:
1. Go to "Scenario 3: Identical Items" tab
2. **Observe the two Ketchup bottles**:
   - Both named "Ketchup"
   - But each has a different ID (e.g., "b4e0c249" and "18b5d38b")
   - First ketchup: 500ml (Roommate B)
   - Second ketchup: 300ml (Roommate C)
3. **Request from first ketchup**:
   - Go to "Overview" tab
   - Add a portion request for first ketchup bottle
   - Only the first bottle's quantity is affected
4. **Request from second ketchup**:
   - Add a portion request for second ketchup bottle
   - Only the second bottle's quantity is affected
5. **Verify independence**:
   - Each bottle's inventory is completely separate
   - Consuming from one doesn't affect the other

### What Happened:
- Items are identified by UUID, not by name
- Two Ketchup bottles have different UUIDs
- All operations track by ID, never by name
- UI displays both name and short ID for clarity

---

## Scenario 4: Inventory Correction ✅

**Goal**: Correct inventory when app doesn't match reality

### Steps:
1. Go to "Scenario 4: Correction" tab
2. **Select an item** to correct:
   - Click the dropdown "Select Item to Correct"
   - Choose any item (e.g., "Milk")
3. **Current quantity shows**:
   - Displays: "Current quantity: X liters"
4. **Correct it**:
   - Enter new quantity (e.g., 0 if it was consumed)
   - Enter reason (e.g., "Found item was consumed without recording")
   - Click "Apply Correction"
5. **See result**:
   - Success message appears
   - Item quantity is updated
6. **Check correction history**:
   - Scroll down to "Correction History (Audit Trail)"
   - See your correction with: timestamp, old→new quantity, and reason

### What Happened:
- Admin can manually fix inventory to match reality
- All corrections are logged with full details
- Nothing is hidden - complete audit trail is visible
- Corrections are timestamped and reasoned

---

## Full Integration Test

### Complete Workflow:
1. **Add a new item** (Overview tab):
   - Name: "Cheese"
   - Quantity: 2
   - Unit: "blocks"
   - Expires in: 24 hours
   - Added by: Your name

2. **Request the item** (use the new item):
   - Request portion: 1 block
   - Another roommate requests: 1 block

3. **Approve requests**:
   - Approve roommate 1 → Success
   - Approve roommate 2 → Success (only 1 block left)
   - Try to request 0.5 more → Should fail

4. **Consume portion**:
   - Click "Consume" on an approved request
   - See quantity update

5. **Correct inventory**:
   - Go to Scenario 4
   - Find the cheese item
   - If calculation is off, correct it
   - See it logged

---

## API Testing (Advanced)

You can also test via API calls:

```powershell
# Get all items
Invoke-WebRequest http://localhost:3001/api/items -UseBasicParsing | ConvertFrom-Json | ConvertTo-Json

# Get all requests
Invoke-WebRequest http://localhost:3001/api/requests -UseBasicParsing | ConvertFrom-Json | ConvertTo-Json

# Get full system state
Invoke-WebRequest http://localhost:3001/api/full-state -UseBasicParsing | ConvertFrom-Json | ConvertTo-Json
```

---

## Expected Results Summary

### ✅ Scenario 1: Double Allocation
- First approval: SUCCESS ✓
- Second approval: BLOCKED ✓
- Error message: Shows available quantity ✓

### ✅ Scenario 2: Spoilage  
- Approvals show expiration time ✓
- Old approvals can be expired ✓
- Expired status prevents consumption ✓

### ✅ Scenario 3: Identical Items
- Both ketchups tracked separately ✓
- Each has unique ID ✓
- Operations don't cross over ✓

### ✅ Scenario 4: Correction
- Quantity can be changed ✓
- Reason is recorded ✓
- Audit trail shows history ✓

---

## Troubleshooting

### Backend not responding?
```bash
# Check server is running
npm start

# Should see: "FridgePolice server running on port 3001"
```

### Page not loading?
- Ensure `npm install` was run
- Clear browser cache (Ctrl+Shift+Delete)
- Check browser console for error messages

### Data reset needed?
```bash
# Restart the server - data resets automatically
npm start
```

---

## Notes

- Server stores data in memory only (resets on restart)
- All mock data is initialized on startup
- The UI auto-refreshes every 10 seconds
- Timestamps are in UTC (2026-04-16T format)
- All IDs are UUIDs for uniqueness
