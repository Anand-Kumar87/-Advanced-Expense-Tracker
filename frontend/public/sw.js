const CACHE_NAME = 'expense-tracker-v1';
const urlsToCache = [
    '/',
    '/static/js/bundle.js',
    '/static/css/main.css',
    '/manifest.json',
    '/favicon.ico'
];

// Install event
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache);
            })
    );
});

// Fetch event
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Return cached version or fetch from network
                if (response) {
                    return response;
                }
                return fetch(event.request);
            }
        )
    );
});

// Activate event
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});

// Background sync for offline expense submission
self.addEventListener('sync', event => {
    if (event.tag === 'expense-sync') {
        event.waitUntil(syncExpenses());
    }
});

async function syncExpenses() {
    try {
        // Get pending expenses from IndexedDB
        const pendingExpenses = await getPendingExpenses();
        
        for (const expense of pendingExpenses) {
            try {
                const response = await fetch('/api/expenses', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${expense.token}`
                    },
                    body: JSON.stringify(expense.data)
                });
                
                if (response.ok) {
                    // Remove from pending list
                    await removePendingExpense(expense.id);
                    
                    // Show notification
                    self.registration.showNotification('Expense Synced', {
                        body: `Expense "${expense.data.description}" has been synced`,
                        icon: '/icon-192x192.png'
                    });
                }
            } catch (error) {
                console.error('Failed to sync expense:', error);
            }
        }
    } catch (error) {
        console.error('Background sync failed:', error);
    }
}

// Push notification handler
self.addEventListener('push', event => {
    const options = {
        body: event.data ? event.data.text() : 'New notification',
        icon: '/icon-192x192.png',
        badge: '/badge-72x72.png',
        vibrate: [100, 50, 100],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        }
    };
    
    event.waitUntil(
        self.registration.showNotification('Expense Tracker', options)
    );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
    console.log('Notification clicked');
    event.notification.close();
    
    event.waitUntil(
        clients.openWindow('/')
    );
});

// Helper functions for IndexedDB operations
async function getPendingExpenses() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ExpenseTrackerDB', 1);
        
        request.onerror = () => reject(request.error);
        
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction(['pendingExpenses'], 'readonly');
            const store = transaction.objectStore('pendingExpenses');
            const getAllRequest = store.getAll();
            
            getAllRequest.onsuccess = () => resolve(getAllRequest.result);
            getAllRequest.onerror = () => reject(getAllRequest.error);
        };
        
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains('pendingExpenses')) {
                db.createObjectStore('pendingExpenses', { keyPath: 'id' });
            }
        };
    });
}

async function removePendingExpense(id) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ExpenseTrackerDB', 1);
        
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction(['pendingExpenses'], 'readwrite');
            const store = transaction.objectStore('pendingExpenses');
            const deleteRequest = store.delete(id);
            
            deleteRequest.onsuccess = () => resolve();
            deleteRequest.onerror = () => reject(deleteRequest.error);
        };
    });
}