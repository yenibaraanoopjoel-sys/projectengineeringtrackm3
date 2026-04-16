const express = require('express');
const cors = require('cors');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();

app.use(cors());
app.use(express.json());

// Serve static files (index.html)
app.use(express.static(path.join(__dirname)));

// =====================================================
// FRIDGE POLICE SYSTEM - In-Memory State Store
// =====================================================
// This handles all 4 scenarios:
// 1. Double allocation prevention
// 2. Spoilage/expiration handling
// 3. Identical items distinction
// 4. Inventory correction

class FoodStore {
  constructor() {
    // Food items with unique IDs
    this.items = [];
    this.requests = [];
    this.approvals = [];
    this.corrections = [];
    
    // Initialize with mock data
    this.initializeMockData();
  }

  initializeMockData() {
    // Create some initial food items
    this.items.push({
      id: uuidv4(),
      name: 'Pizza',
      quantity: 0.25, // 25% - the problematic amount for Scenario 1
      unit: 'percentage',
      addedBy: 'Roommate A',
      addedAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // expires tomorrow
    });

    this.items.push({
      id: uuidv4(),
      name: 'Ketchup', // First ketchup bottle
      quantity: 500,
      unit: 'ml',
      addedBy: 'Roommate B',
      addedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // expires in 30 days
    });

    this.items.push({
      id: uuidv4(),
      name: 'Ketchup', // Second ketchup bottle - identical name, different ID (Scenario 3)
      quantity: 300,
      unit: 'ml',
      addedBy: 'Roommate C',
      addedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      expiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000) // expires in 45 days
    });

    this.items.push({
      id: uuidv4(),
      name: 'Milk',
      quantity: 2,
      unit: 'liters',
      addedBy: 'Roommate A',
      addedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // expires in 3 days
    });
  }

  // =====================================================
  // SCENARIO 1: Prevent double allocation of last portion
  // =====================================================
  requestPortion(itemId, roommate, quantityRequested) {
    const item = this.items.find(i => i.id === itemId);
    if (!item) return { success: false, error: 'Item not found' };

    // Check if quantity is available
    if (quantityRequested > item.quantity) {
      return { success: false, error: 'Not enough quantity available' };
    }

    const requestId = uuidv4();
    const request = {
      id: requestId,
      itemId,
      roommate,
      quantityRequested,
      status: 'pending', // pending, approved, consumed, expired
      requestedAt: new Date(),
      approvedAt: null,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) // Request expires in 48 hours
    };

    this.requests.push(request);
    return { success: true, requestId, message: 'Portion requested' };
  }

  // Approval logic - CRITICAL for Scenario 1
  approvePortion(requestId) {
    const request = this.requests.find(r => r.id === requestId);
    if (!request) return { success: false, error: 'Request not found' };
    
    if (request.status !== 'pending') {
      return { success: false, error: 'Request is not pending' };
    }

    const item = this.items.find(i => i.id === request.itemId);
    if (!item) return { success: false, error: 'Item not found' };

    // SCENARIO 1 LOGIC: Check if the quantity is still available
    // This prevents the "last 25% pizza" issue
    const totalApprovedQuantity = this.requests
      .filter(r => r.itemId === request.itemId && r.status === 'approved')
      .reduce((sum, r) => sum + r.quantityRequested, 0);

    const availableQuantity = item.quantity - totalApprovedQuantity;

    if (request.quantityRequested > availableQuantity) {
      return {
        success: false,
        error: `Cannot approve. Only ${availableQuantity} available now (other requests are approved but not yet consumed)`,
        availableQuantity
      };
    }

    // Approval successful
    request.status = 'approved';
    request.approvedAt = new Date();

    return {
      success: true,
      message: `Portion approved for ${request.roommate}`,
      approvalId: requestId
    };
  }

  // =====================================================
  // SCENARIO 2: Handle spoilage and approved but unclaimed food
  // =====================================================
  consumePortion(requestId) {
    const request = this.requests.find(r => r.id === requestId);
    if (!request) return { success: false, error: 'Request not found' };

    if (request.status !== 'approved') {
      return { success: false, error: 'Portion must be approved before consuming' };
    }

    // Check if request has expired
    if (new Date() > request.expiresAt) {
      request.status = 'expired';
      return { success: false, error: 'Approval expired. Cannot consume.' };
    }

    const item = this.items.find(i => i.id === request.itemId);
    if (!item) return { success: false, error: 'Item not found' };

    // Deduct quantity
    item.quantity -= request.quantityRequested;
    request.status = 'consumed';
    request.consumedAt = new Date();

    return {
      success: true,
      message: `${request.roommate} consumed ${request.quantityRequested}`,
      remainingQuantity: item.quantity
    };
  }

  // Scenario 2: Handle expired approvals
  // This is called periodically to clean up old approvals
  expireOldApprovals() {
    const now = new Date();
    const expiredRequests = this.requests.filter(
      r => r.status === 'approved' && now > r.expiresAt
    );

    expiredRequests.forEach(request => {
      request.status = 'expired';
    });

    return {
      expiredCount: expiredRequests.length,
      message: `${expiredRequests.length} old approvals have expired`
    };
  }

  // =====================================================
  // SCENARIO 3: Distinguish identical items
  // =====================================================
  // Already handled by giving each item a unique ID
  // Even if names are identical, the IDs are different
  getItemsWithDistinction() {
    return this.items.map(item => ({
      ...item,
      displayId: item.id.substring(0, 8), // Show short ID for UI
      isExpired: new Date() > item.expiresAt
    }));
  }

  // =====================================================
  // SCENARIO 4: Allow inventory correction
  // =====================================================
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

    return {
      success: true,
      message: `Inventory corrected: ${oldQuantity} -> ${newQuantity}`,
      correction
    };
  }

  // Get all state for debugging/display
  getFullState() {
    return {
      items: this.getItemsWithDistinction(),
      requests: this.requests,
      corrections: this.corrections
    };
  }
}

// Initialize store
const store = new FoodStore();

// =====================================================
// API ROUTES
// =====================================================

// Get all items with current state
app.get('/api/items', (req, res) => {
  const items = store.getItemsWithDistinction();
  res.json(items);
});

// Get all requests
app.get('/api/requests', (req, res) => {
  res.json(store.requests);
});

// Get all corrections (for audit trail)
app.get('/api/corrections', (req, res) => {
  res.json(store.corrections);
});

// Add a new food item
app.post('/api/items', (req, res) => {
  const { name, quantity, unit, addedBy, expiresIn } = req.body;

  const newItem = {
    id: require('uuid').v4(),
    name,
    quantity,
    unit,
    addedBy,
    addedAt: new Date(),
    expiresAt: new Date(Date.now() + expiresIn * 60 * 60 * 1000) // expiresIn in hours
  };

  store.items.push(newItem);
  res.json({ success: true, item: newItem });
});

// Request a portion
app.post('/api/requests', (req, res) => {
  const { itemId, roommate, quantityRequested } = req.body;
  const result = store.requestPortion(itemId, roommate, quantityRequested);
  res.json(result);
});

// Approve a portion request
app.post('/api/approvals/:requestId', (req, res) => {
  const result = store.approvePortion(req.params.requestId);
  res.json(result);
});

// Consume an approved portion
app.post('/api/consume/:requestId', (req, res) => {
  const result = store.consumePortion(req.params.requestId);
  res.json(result);
});

// Correct inventory (Scenario 4)
app.post('/api/correct-inventory', (req, res) => {
  const { itemId, newQuantity, reason } = req.body;
  const result = store.correctInventory(itemId, newQuantity, reason);
  res.json(result);
});

// Expire old approvals
app.post('/api/expire-approvals', (req, res) => {
  const result = store.expireOldApprovals();
  res.json(result);
});

// Get full state (for debugging)
app.get('/api/full-state', (req, res) => {
  res.json(store.getFullState());
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`FridgePolice server running on port ${PORT}`);
});
