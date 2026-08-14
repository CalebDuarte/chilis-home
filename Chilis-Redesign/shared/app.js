const cartStore = 'chilisCart'
const azTax = 0.056
const themeStore = 'chilisTheme'

//track which cart line currently has its edit box open/so it stays open after renderAllCart() redraws everything

let openEditId = null //null means empty none are open

function getCart(){
    //localstorage only stores strings so JSON.parse it back into real array
    const saved = localStorage.getItem(cartStore)
    if(!saved){
        return [] //nothing is currently saved so its an empty cart
    }
    return JSON.parse(saved)
}

function saveCart(cartArray){
    localStorage.setItem(cartStore, JSON.stringify(cartArray))
}

function formatMoney(num){
    //toFixed(2) is going to always get us 5.00 not just a plain 5
    return "$" + num.toFixed(2)
}

function findMenuItem(id){
    //menuItems is going to be from a seperate file which will need to load before this can run/load in order to grab menu-data
    for(let i = 0; i < menuItems.length; i++){
        if(menuItems[i].id === id){
            return menuItems[i]
        }
    }
    return null //in case something goes wrong and id isnt found or for some reason id does not exist
}

function addToCart(menuItem){
    const cart = getCart()
    let existingLine = null

    //check if item is already somewhere in the cart to prevent duplicates of items where it is not needed
    for(let i = 0; i < cart.length; i++){
        if(cart[i].id === menuItem.id){
            existingLine = cart[i]
        }
    }
    if(existingLine){
        //again if item is already in cart just bumps up total opposed to creating a new line of that item
        existingLine.qty = existingLine.qty + 1
    } else{
        cart.push({
            id: menuItem.id,
            name: menuItem.name,
            price: menuItem.price,
            qty: 1,
            removeIngredients: []// starts empty since nothing has been removed yet
        })
    }
    saveCart()
    renderAllCart()
}

function changeQty(id, amount){
    const cart = getCart()
    const newCart = []

    for(let i = 0; i < cart.length; i++){
        const line = cart[i]
        if(line.id === id){
            line.qty = line.qty + amount
            //if the qty drops to 0 or for some reason below it item will be removed from cart
            if(line.qty > 0){
                newCart.push(line)
            }
        }else{
            newCart.push(line)
        }
    }
    saveCart(newCart)
    renderAllCart()
}

function removeFromCart(id){
    //fitler builds a new array of everything that does not match the id we clicked remove
    const cart = getCart().filter(function(line){
        return line.id !== id
    })
    saveCart(cart)
    renderAllCart()
}

function toggleIngredients(cartId, ingredientName){
    //this is the edit feature we wanted/lets someone check/uncheck an ingredient on an item thats already in their cart
    const cart = getCart()

    for(let i = 0; i < cart.length; i++){
        if(cart[i].id === cartId){
            const removedList = cart[i].removedIngredients
            const spot = removedList.indexOf(ingredientName)

            if(spot === -1 && ingredientName){
                //wasnt removed yet so this unchecks it
                removedList.push(ingredientName)
            }else if(spot !== -1){
                //was already removed so this rechecks it (puts it back)
                removedList.splice(spot,1)
            }
        }
    }
    saveCart(cart)
    renderAllCart()
}

function getSubtotal(){
    //adds up price by qty for every line in the cart, this is all before we add tax
    const cart = getCart()
    let subtotal = 0
    for(let i = 0; i < cart.length; i++){
        subtotal = subtotal + (cart[i].price * cart[i].qty)
    }
    return subtotal
}

function getCartCount(){
    //total number of items not number of lines (2 burgers + 1 fry = 3 not 2)
    const cart = getCart()
    let count = 0
    for(let i = 0; i < cart.length; i++){
        count = count + cart[i].qty
    }
    return count
}

//recommended items
//looks at whats already in the cart and checks each items pairsWith list (from menuItems) to suggest stuff they dont already have

function getRecommendedItems(){
    const cart = getCart()
    const idsInCart = cart.map(function(line){return line.id})
    const suggestions = []

    for(let i = 0; i < cart.length; i++){
        const menuItem = findMenuItem(cart[i].id)
        if(!menuItem || !menuItem.pairsWith) continue//this item has nothing to suggest

        for(let j = 0; j < menuItem.pairsWith.length; j++){
            const pairedId = menuItem.pairsWith[j]
            //dont suggest something they already have in their cart and dont list the same thing twice
            if(idsInCart.indexOf(pairedId) === -1 && suggestions.indexOf(pairedId) === -1){
                suggestions.push(pairedId)
            }
        }
    }
    return suggestions.slice(0, 3).map(findMenuItem).filter(Boolean)//max of three suggestions
}

//cart popup
//the little panel that slides out when you click the cartbtn gets built one time with js and added to any page that is open so there is no need for repeated html

function buildCartPopup(){
    if(document.getElementById('cartPopup')) return 

    const overlay = document.createElement('div')
    overlay.id = 'cartOverlay'
    overlay.className = 'cart-overlay'

    const popup = document.createElement('div')
    popup.id = 'cartPopup'
    popup.className = 'cart-overlay'
    popup.innerHTML = 
    "<div class='cart-popup-top'>" + 
        "<h2>Your Order</h2>" +
        "<button id='cartCloseBtn'>&times;</button>" +
    "</div>" +
    "<div id='cartLines'></div>" +
    "<div id='cartRecommend'></div>" +
    "<div class='cart-subtotal'>" +
        "<span>Subtotal</span>" +
        "<span id='cartSubtotal'>$0.00</span>" +
    "</div>" +
    "<a href='/pages/checkout/' class='btn cart-checkout-btn'>Checkout</a>"

    document.body.appendChild(overlay)
    document.body.appendChild(popup)

    overlay.addEventListener('click', closeCart)
    document.getElementById('cartCloseBtn').addEventListener('click',closeCart)
}

function openCart(){
    document.getElementById("cartPopup").classList.add('open')
    document.getElementById('cartOverlay').classList.remove('open')
}

function toggleCart(){
    //this is what makes clicking the cart buttom show and clicking again hides it
    const popup = document.getElementById('cartPopup')
    if(popup.classList.contains('open')){
        closeCart()
    }else{
        openCart()
    }
}

function toggleEditBox(cartId){
    //if this lines box is already open clicking edit again just closes it
    openEditId = (openEditId === cartId) ? null : cartId
    renderAllCart()
}

function buildEditBoxHtml(line){
    const menuItem = findMenuItem(line.id)
    if(!menuItem || menuItem.ingredients.length === 0){
        return "<p class = 'edit-note'>Nothing to customize on this one"
    }
    
    let html = "<p class = 'edit-note'>Uncheck anything you want left off:</p>"
    for(let i = 0; i < menuItem.length; i++){
        
    }
}

function switchTheme(){
    var element = document.body;
    element.classList.toggle("dark-mode");
}

//checkboxes fire a 'change' event not a click so this needs its own listener
document.addEventListener('change', function(e){
    if(e.target.matches("[data-ingredient]")){
        toggleIngredients(e.target.getAttribute("data-cartid"), e.target.getAttribute("data-ingredient"))
    }
})

document.addEventListener("DOMContentLoaded", function(){
    buildCartPopup()
    renderAllCart()
})