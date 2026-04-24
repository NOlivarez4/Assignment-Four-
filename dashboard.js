const API_URL = '/api/pricing'


// when logout is clicked, tell the server to destroy the session and go back to login
document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch('/logout', {
        method: 'POST'
    })

    window.location.href = '/login.html'
})


async function getProducts() {
    const res = await fetch(API_URL, {
        method: 'GET'
    })

    const products = await res.json()

    if (!res.ok) {
        document.getElementById('productsList').textContent = products.error || 'Failed to load products'
        return
    }

    renderProducts(products)
}


function renderProducts(products) {
    const container = document.getElementById('productsList')

    container.innerHTML = ''

    if (products.length === 0) {
        container.textContent = 'No products yet. Add one above!'
        return
    }

    products.forEach(product => {
        const div = document.createElement('div')

        div.innerHTML = `
      <p><strong>Mongo ID:</strong> ${product._id}</p>
      <p><strong>Product ID:</strong> ${product.id}</p>
      <p><strong>Membership:</strong> ${product.membership_name}</p>
      <p><strong>Price:</strong> ${product.membership_price_text}</p>
      <p><strong>Description:</strong> ${product.description}</p>
      <p><strong>Image:</strong> ${product.image}</p>
      <p><strong>Active:</strong> ${product.active}</p>
      <p><strong>Duration:</strong> ${product.duration}</p>

      <button onclick="startEdit(
        '${product._id}',
        '${product.id}',
        '${String(product.membership_name).replace(/'/g, "\\'")}',
        '${String(product.membership_price_text).replace(/'/g, "\\'")}',
        '${String(product.description).replace(/'/g, "\\'")}',
        '${String(product.image).replace(/'/g, "\\'")}',
        '${String(product.active).replace(/'/g, "\\'")}',
        '${String(product.duration).replace(/'/g, "\\'")}'
      )">Edit</button>

      <button onclick="deleteProduct('${product._id}')">Delete</button>
      <hr>
    `

        container.appendChild(div)
    })
}


document.getElementById('createProductForm').addEventListener('submit', async (e) => {

    const id = Number(document.getElementById('id').value)
    const membership_name = document.getElementById('membership_name').value
    const membership_price_text = document.getElementById('membership_price_text').value
    const description = document.getElementById('description').value
    const image = document.getElementById('image').value
    const active = document.getElementById('active').value
    const duration = document.getElementById('duration').value

    const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            id,
            membership_name,
            membership_price_text,
            description,
            image,
            active,
            duration
        })
    })

    const data = await res.json()

    if (!res.ok) {
        document.getElementById('createMsg').style.color = 'red'
        document.getElementById('createMsg').textContent = data.error || 'Failed to create product'
        return
    }

    document.getElementById('createMsg').style.color = 'green'
    document.getElementById('createMsg').textContent = 'Product created!'
    document.getElementById('createProductForm').reset()

    getProducts()
})


async function deleteProduct(id) {
    const confirmed = confirm('Are you sure you want to delete this product?')
    if (!confirmed) return

    const res = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE'
    })

    const data = await res.json()

    if (!res.ok) {
        alert(data.error || 'Failed to delete product')
        return
    }

    getProducts()
}

function startEdit(mongoID, id, name, price, description, image, active, duration) {
    document.getElementById('editSection').style.display = 'block'

    document.getElementById('editProductMongoId').value = mongoID
    document.getElementById('editProductId').value = id
    document.getElementById('editMembershipName').value = name
    document.getElementById('editMembershipPriceText').value = price
    document.getElementById('editDescription').value = description
    document.getElementById('editImage').value = image
    document.getElementById('editActive').value = active
    document.getElementById('editDuration').value = duration

    document.getElementById('editMsg').textContent = ''

    document.getElementById('editSection').scrollIntoView()
}


document.getElementById('cancelEditBtn').addEventListener('click', () => {
    document.getElementById('editSection').style.display = 'none'
})


document.getElementById('saveEditBtn').addEventListener('click', async () => {

    const mongoID = document.getElementById('editProductMongoId').value
    const id = document.getElementById('editProductId').value
    const membership_name = document.getElementById('editMembershipName').value
    const membership_price_text = document.getElementById('editMembershipPriceText').value
    const description = document.getElementById('editDescription').value
    const image = document.getElementById('editImage').value
    const active = document.getElementById('editActive').value
    const duration = document.getElementById('editDuration').value

    const res = await fetch(`${API_URL}/${mongoID}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            mongoID,
            id,
            membership_name,
            membership_price_text,
            description,
            image,
            active,
            duration
        })
    })

    const data = await res.json()

    if (!res.ok) {
        document.getElementById('editMsg').style.color = 'red'
        document.getElementById('editMsg').textContent = data.error || 'Failed to update product'
        return
    }

    document.getElementById('editMsg').style.color = 'green'
    document.getElementById('editMsg').textContent = 'Product updated!'
    document.getElementById('editSection').style.display = 'none'

    getProducts()
})
getProducts()
