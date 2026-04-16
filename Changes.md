# FridgePolice - Implementation Documentation

## Project Overview

FridgePolice is a roommate food tracking application that manages shared food items, portion requests, approvals, and inventory. The app is designed to handle real-world messy situations that break clean workflows.

### Technology Stack
- **Backend**: Node.js + Express.js
- **Frontend**: HTML5 + Vanilla JavaScript (no build tools needed)
- **State Management**: In-memory with mock data
- **Architecture**: REST API with tab-based UI

### How to Run
```bash
npm install
npm start
```
The server will run on `http://localhost:3001`
The UI will be available at `http://localhost:3001/index.html` (configured via Express static serving)

---

## Scenario Implementation Details

### Scenario 1: Prevent Double Allocation of the Last Portion

**Problem**: Two roommates (B and C) both try to request the final 25% pizza. Without proper logic, the system could approve both requests, causing double-allocation of the same food.

**Solution Implementation**:

1. **Unique IDs for Requests**: Each portion request gets a unique ID (UUID)
2. **Request Tracking**: All requests are stored with status: `pending`, `approved`, `consumed`, or `expired`
3. **Approval Validation Logic** (in `approvePortion` method):
   ```javascript
   // When approving, calculate how much is ACTUALLY available
   const totalApprovedQuantity = this.requests
     .filter(r => r.itemId === request.itemId && r.status === 'approved')
     .reduce((sum, r) => sum + r.quantityRequested, 0);

   const availableQuantity = item.quantity - totalApprovedQuantity;

   // Prevent approval if quantity isn't available
   if (request.quantityRequested > availableQuantity) {
     return { success: false, error: "Cannot approve..." }
   }
   ```

4. **How it Works**:
   - Roommate B requests 0.25 (25%) pizza ✓ Request created
   - Owner approves B's request ✓ Approved (0.25 deducted from available)
   - Roommate C requests 0.25 pizza ✓ Request created
   - Owner tries to approve C's request ✗ **BLOCKED** - Only 0 remaining after B's approval

---

### Scenario 2: Handle Spoilage & Approved but Unclaimed Food

**Problem**: Food is approved for a roommate but they never consume it. Eventually it spoils and gets thrown away. Old approvals should not block food forever.

**Solution Implementation**:

1. **Expiration Timestamps**: Each approval has an `expiresAt` timestamp set to 48 hours from approval time
   ```javascript
   const request = {
     // ...
     expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) // 48 hours
   };
   ```

2. **Automatic Expiration Check** (in `consumePortion` method):
   ```javascript
   if (new Date() > request.expiresAt) {
     request.status = 'expired';
     return { success: false, error: 'Approval expired. Cannot consume.' };
   }
   ```

3. **Manual Expiration Trigger**: `expireOldApprovals()` method to mark expired requests
   ```javascript
   expireOldApprovals() {
     const now = new Date();
     const expiredRequests = this.requests.filter(
       r => r.status === 'approved' && now > r.expiresAt
     );
     expiredRequests.forEach(request => {
       request.status = 'expired';
     });
   }
   ```

4. **How it Works**:
   - Roommate A gets approval for milk
   - 48 hours pass without consumption
   - Approval automatically becomes invalid
   - Quantity is never deducted, remains available for others
   - UI shows approval status as "EXPIRED"

---

### Scenario 3: Distinguish Between Identical Items

**Problem**: Two roommates log the same item name (e.g., two ketchup bottles). The system must track them separately.

**Solution Implementation**:

1. **Unique IDs for All Items**: Every food item gets a UUID when created
   ```javascript
   const newItem = {
     id: require('uuid').v4(),  // Globally unique identifier
     name: 'Ketchup',            // Same name possible
     quantity: 500,
     unit: 'ml',
     // ... other fields
   };
   ```

2. **Display Strategy**: UI shows both name and short ID
   ```javascript
   displayId: item.id.substring(0, 8)  // Show first 8 chars of UUID
   ```
   Example display: "Ketchup (a1b2c3d4)"

3. **Independent Tracking**: All operations reference the item ID, not name
   - Request created with `itemId` (UUID)
   - Inventory tracked separately per ID
   - Requests never conflict between identical items

4. **How it Works**:
   - Roommate A adds "Ketchup" (ID: abc123...) - 500ml
   - Roommate B adds "Ketchup" (ID: def456...) - 300ml
   - Both stored separately, never mixed
   - Each can be requested/consumed independently
   - UI clearly shows the short ID to prevent confusion

---

### Scenario 4: Correct Inventory When App Doesn't Match Reality

**Problem**: The app shows food is available, but someone ate it without recording it. The app must allow corrections.

**Solution Implementation**:

1. **Correction Method** (endpoint: `POST /api/correct-inventory`)
   ```javascript
   correctInventory(itemId, newQuantity, reason) {
     const item = this.items.find(i => i.id === itemId);
     if (!item) return { success: false, error: 'Item not found' };

     const oldQuantity = item.quantity;
     item.quantity = newQuantity;

     const correction = {
       id: uuidv4(),
       itemId,
       oldQuantity,
       newQuantity,
       difference: newQuantity - oldQuantity,
       reason,
       correctedBy: 'System/Admin',
       correctedAt: new Date()
     };

     this.corrections.push(correction);
     return { success: true, correction };
   }
   ```

2. **Audit Trail**: All corrections are logged with:
   - Old and new quantity
   - Reason for change
   - Timestamp
   - Item ID

3. **UI Implementation**:
   - Dropdown to select item
   - Input field for new quantity
   - Textarea for reason
   - History display showing all past corrections

4. **How it Works**:
   - App shows milk: 2L
   - Roommates notice fridge is empty (someone ate it)
   - Admin selects milk and sets quantity to 0
   - Enters reason: "Found consumed without recording"
   - Correction applied and logged
   - History shows all past adjustments for transparency

---

## Architecture Decisions

### 1. In-Memory State
- **Choice**: In-memory store instead of database
- **Reasoning**: Keeps the prototype simple and focused on logic, not infrastructure
- **Implication**: Data resets on server restart (fine for prototype)

### 2. REST API Design
- **Endpoints**: Separate endpoints for requests, approvals, consumption, corrections
- **Atomicity**: Each operation is atomic (single API call)
- **Error Handling**: Comprehensive validation on server side

### 3. Frontend Architecture
- **Single HTML File**: All UI in one file (index.html)
- **Tab-based Navigation**: Each scenario gets a dedicated tab
- **Auto-refresh**: Data refreshes every 10 seconds to show real-time updates
- **Client-side Rendering**: JavaScript dynamically builds HTML

### 4. State Management
```
FoodStore (Server)
├── items[] - All food items with unique IDs
├── requests[] - All portion requests with status tracking
├── approvals[] - (implicit in request status)
├── corrections[] - Audit trail for all changes
└── Methods for each operation
```

### 5. Timestamp-Based Expiration
- **Approval TTL**: 48 hours
- **Expiration Check**: Happens when consuming and can be triggered manually
- **No Background Jobs**: Server doesn't continuously scan for expiration (simplified)

---

## Key Engineering Properties

### 1. Correctness
- **No Double Allocation**: Approved quantities deducted before checking availability
- **Fair Expiration**: Old approvals don't block food forever
- **Audit Trail**: All changes logged for transparency

### 2. Clarity
- **Unique IDs**: Every item and request has distinct identifier
- **Status Tracking**: Every request has explicit status (pending/approved/consumed/expired)
- **Timestamps**: All operations recorded with exact time

### 3. Simplicity
- **No Database Complexity**: Single JavaScript file with business logic
- **Clear Flow**: Request → Approve → Consume (or Expire)
- **Minimal Dependencies**: Express, UUID, CORS only

### 4. Testability
- **Isolated Scenarios**: Each scenario has dedicated UI tab
- **Manual Testing UI**: Full interface to test all operations
- **State Visibility**: "All Requests" tab shows complete state

---

## Testing the Implementation

### Testing Scenario 1 (Double Allocation):
1. Go to "Scenario 1: Double Allocation" tab
2. Click "Request Portion" for Roommate B (quantity 0.25)
3. Click "Approve" on B's request
4. Click "Request Portion" for Roommate C (quantity 0.25)
5. Try to approve C's request → **Should see error: "Cannot approve. Only 0 available"**

### Testing Scenario 2 (Spoilage):
1. Go to "Scenario 2: Spoilage" tab
2. See active approvals with remaining hours
3. Click "Expire Old Approvals" to manually expire requests
4. Expired requests change status to "EXPIRED"
5. Their quantities are freed up

### Testing Scenario 3 (Identical Items):
1. Go to "Scenario 3: Identical Items" tab
2. See two "Ketchup" items with different IDs
3. Each has independent quantity tracking
4. Can request/approve/consume each separately

### Testing Scenario 4 (Correction):
1. Go to "Scenario 4: Correction" tab
2. Select an item from dropdown
3. Enter new quantity and reason
4. Click "Apply Correction"
5. See correction appears in history with timestamp and reason

---

## Mock Data

The system initializes with sample data to demonstrate all scenarios:

```javascript
// Pizza - 25% remaining (for Scenario 1: double allocation test)
Pizza: 0.25, addedBy: Roommate A

// Two identical Ketchup bottles (for Scenario 3: distinction test)
Ketchup #1: 500ml, addedBy: Roommate B
Ketchup #2: 300ml, addedBy: Roommate C

// Milk - for general testing
Milk: 2L, addedBy: Roommate A
```

---

## API Reference

### Items
- `GET /api/items` - Get all food items
- `POST /api/items` - Create new item

### Requests
- `GET /api/requests` - Get all portion requests
- `POST /api/requests` - Create new request
- `POST /api/approvals/:requestId` - Approve a request
- `POST /api/consume/:requestId` - Consume approved portion
- `POST /api/expire-approvals` - Mark old approvals as expired

### Corrections
- `GET /api/corrections` - Get all corrections
- `POST /api/correct-inventory` - Apply inventory correction

### Utilities
- `GET /api/full-state` - Get complete system state
- `GET /api/health` - Health check

---

## Future Enhancements (Not Required for This Prototype)

1. **Persistence**: Add database (MongoDB, PostgreSQL)
2. **Authentication**: Track which roommate is logged in
3. **Notifications**: Real-time alerts for approvals/expiration
4. **Analytics**: Track consumption patterns
5. **Advanced Expiration**: Predict spoilage based on item type
6. **Image Upload**: Add photos of items
7. **Search**: Filter items by name, date added, etc.

---

## Design Philosophy

This prototype follows the principle of **"Simple but Correct"**:

- **No unnecessary complexity**: Only code needed to handle the 4 scenarios
- **Clear logic**: Business rules are explicit and easy to review
- **Transparent state**: Full visibility into all operations
- **Easy to test**: Every feature has a dedicated UI for manual testing
- **Maintainable**: Code is readable and well-commented

The goal is to demonstrate that the required logic can be implemented cleanly without a complex architecture.
